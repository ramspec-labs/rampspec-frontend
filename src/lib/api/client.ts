import { ApiError, type Page, type ApiResponse, type ResponseHeaders } from "./types";
import {
  registerTenantCacheClearer,
  tenantCacheKey,
  tenantCachePrefix,
} from "@/lib/org/tenant-cache";

export type ApiClientOptions = {
  baseUrl: string;
  fetcher?: typeof fetch;
  getOrganizationId?: () => string | undefined;
  getToken?: () => string | undefined;
  /**
   * Opt-in in-memory GET response cache lifetime in milliseconds.
   * Responses are keyed by organization through the central tenant cache
   * registry and are dropped when that organization is switched away from.
   * Omit or set to 0 to disable caching (the default).
   */
  cacheTtlMs?: number;
};

export type ExportDownloadResult =
  | { status: "success"; blob: Blob; filename: string }
  | { status: "aborted" }
  | { status: "unauthorized" }
  | { status: "error"; code: string };

export class ApiClient {
  private readonly fetcher: typeof fetch;
  private readonly MAX_DOWNLOAD_SIZE = 500 * 1024 * 1024; // 500 MB
  private readonly DOWNLOAD_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
  private readonly ALLOWED_CONTENT_TYPES = [
    "application/json",
    "text/csv",
    "application/zip",
    "application/octet-stream",
  ];

  constructor(private readonly options: ApiClientOptions) {
    this.fetcher = options.fetcher ?? fetch;
    registerTenantCacheClearer((previousOrganizationId) =>
      this.clearTenantCache(previousOrganizationId),
    );
  }

  /**
   * Drops cached responses for one organization (or every cached
   * response when no organization is given) without touching entries
   * that belong to other organizations.
   */
  clearTenantCache(organizationId?: string): void {
    if (!organizationId) {
      this.cache.clear();
      return;
    }
    const prefix = tenantCachePrefix(organizationId);
    if (!prefix) return;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) this.cache.delete(key);
    }
  }

  async get<T>(
    path: string,
    params?: Record<string, string | undefined>,
  ): Promise<T> {
    const url = new URL(path, this.options.baseUrl);
    Object.entries(params ?? {}).forEach(
      ([key, value]) => value && url.searchParams.set(key, value),
    );
    const cacheKey = this.cacheKeyFor(url.toString());
    if (cacheKey) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.data as T;
      }
      this.cache.delete(cacheKey);
    }
    const data = await this.request<T>(url.toString(), { method: "GET" });
    if (cacheKey) {
      this.cache.set(cacheKey, {
        data,
        expiresAt: Date.now() + (this.options.cacheTtlMs ?? 0),
      });
    }
    return data;
  }

  async list<T>(
    path: string,
    params?: Record<string, string | undefined>,
  ): Promise<Page<T>> {
    return this.get<Page<T>>(path, params);
  }

  async post<T>(
    path: string,
    body: unknown,
    idempotencyKey: string,
  ): Promise<T> {
    return this.request<T>(new URL(path, this.options.baseUrl).toString(), {
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      method: "POST",
    });
  }

  async postWithMetadata<T>(
    path: string,
    body: unknown,
    idempotencyKey: string,
  ): Promise<ApiResponse<T>> {
    return this.requestWithMetadata<T>(new URL(path, this.options.baseUrl).toString(), {
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      method: "POST",
    });
  }

  async downloadExport(
    path: string,
    signal?: AbortSignal,
  ): Promise<ExportDownloadResult> {
    try {
      // Create combined signal with timeout
      const timeoutAbortController = new AbortController();
      const timeoutId = setTimeout(() => timeoutAbortController.abort(), this.DOWNLOAD_TIMEOUT_MS);

      const combinedSignal = this.combineSignals(signal, timeoutAbortController.signal);

      const token = this.options.getToken?.();
      const organizationId = this.options.getOrganizationId?.();

      const response = await this.fetcher(new URL(path, this.options.baseUrl).toString(), {
        method: "GET",
        headers: {
          accept: this.ALLOWED_CONTENT_TYPES.join(", "),
          ...(organizationId ? { "X-RampSpec-Organization": organizationId } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (response.status === 401 || response.status === 403) {
        return { status: "unauthorized" };
      }

      if (!response.ok) {
        const error = response.status >= 500 ? "server_error" : "request_failed";
        return { status: "error", code: error };
      }

      // Check content type
      const contentType = response.headers.get("content-type") || "";
      if (!this.ALLOWED_CONTENT_TYPES.some((type) => contentType.includes(type))) {
        return { status: "error", code: "invalid_content_type" };
      }

      // Check content length
      const contentLength = response.headers.get("content-length");
      if (contentLength && parseInt(contentLength, 10) > this.MAX_DOWNLOAD_SIZE) {
        return { status: "error", code: "file_too_large" };
      }

      // Stream and check size during download
      const chunks: Uint8Array[] = [];
      let totalSize = 0;

      if (!response.body) {
        return { status: "error", code: "empty_response" };
      }

      const reader = response.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          totalSize += value.byteLength;
          if (totalSize > this.MAX_DOWNLOAD_SIZE) {
            reader.cancel();
            return { status: "error", code: "file_too_large" };
          }

          chunks.push(value);
        }
      } finally {
        reader.releaseLock();
      }

      // Reconstruct blob
      const blob = new Blob(chunks, { type: contentType });

      // Sanitize filename
      const filename = this.sanitizeFilename(
        response.headers.get("content-disposition"),
        contentType,
      );

      return { status: "success", blob, filename };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return { status: "aborted" };
      }
      return { status: "error", code: "unknown" };
    }
  }

  private combineSignals(...signals: (AbortSignal | undefined)[]): AbortSignal {
    const controller = new AbortController();
    const validSignals = signals.filter((s): s is AbortSignal => s !== undefined);

    if (validSignals.length === 0) {
      return controller.signal;
    }

    for (const signal of validSignals) {
      if (signal.aborted) {
        controller.abort();
        return controller.signal;
      }
      signal.addEventListener("abort", () => controller.abort());
    }

    return controller.signal;
  }

  private sanitizeFilename(contentDisposition: string | null, contentType: string): string {
    if (!contentDisposition) {
      // Fallback based on content type
      if (contentType.includes("json")) return "export.json";
      if (contentType.includes("csv")) return "export.csv";
      if (contentType.includes("zip")) return "export.zip";
      return "export";
    }

    // Extract filename from Content-Disposition header
    const filenameMatch = contentDisposition.match(/filename\*?=(?:"([^"]*)"|([^;,\s]*))/i);
    let filename = filenameMatch ? filenameMatch[1] || filenameMatch[2] : "export";

    // Remove path separators and control characters
    filename = filename
      .replace(/[\\/]/g, "_")
      .replace(/[\x00-\x1f\x7f]/g, "")
      .substring(0, 255);

    return filename || "export";
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    const response = await this.requestWithMetadata<T>(url, init);
    return response.data;
  }

  private async requestWithMetadata<T>(url: string, init: RequestInit): Promise<ApiResponse<T>> {
    const token = this.options.getToken?.();
    const organizationId = this.options.getOrganizationId?.();
    const response = await this.fetcher(url, {
      ...init,
      headers: {
        accept: "application/json",
        ...(organizationId
          ? { "X-RampSpec-Organization": organizationId }
          : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    if (!response.ok) {
      let problem;
      try {
        problem = await response.json();
      } catch {
        problem = {
          status: response.status,
          title: response.statusText,
          type: "about:blank",
        };
      }
      throw new ApiError(problem);
    }
    const data = await response.json() as T;
    const headers: ResponseHeaders = {
      status: response.status,
      idempotencyReplayKey: response.headers.get("Idempotency-Replay-Key") ?? undefined,
    };
    return { data, headers };
  }
}
