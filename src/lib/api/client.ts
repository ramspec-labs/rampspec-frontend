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

export type RequestOptions = {
  /** Abort signal for cancelling in-flight requests, e.g. on tenant switch. */
  signal?: AbortSignal;
};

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
    options?: RequestOptions,
  ): Promise<T> {
    const url = new URL(path, this.options.baseUrl);
    Object.entries(params ?? {}).forEach(
      ([key, value]) => value && url.searchParams.set(key, value),
    );
    return this.request<T>(url.toString(), { method: "GET" }, options);
  }

  async list<T>(
    path: string,
    params?: Record<string, string | undefined>,
    options?: RequestOptions,
  ): Promise<Page<T>> {
    return this.get<Page<T>>(path, params, options);
  }

  async post<T>(
    path: string,
    body: unknown,
    idempotencyKey: string,
    options?: RequestOptions,
  ): Promise<T> {
    return this.request<T>(new URL(path, this.options.baseUrl).toString(), {
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      method: "POST",
    }, options);
  }

  async postWithMetadata<T>(
    path: string,
    body: unknown,
    idempotencyKey: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<T>> {
    return this.requestWithMetadata<T>(new URL(path, this.options.baseUrl).toString(), {
      body: JSON.stringify(body),
      headers: {
        "content-type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      method: "POST",
    }, options);
  }

  private async request<T>(url: string, init: RequestInit, options?: RequestOptions): Promise<T> {
    const response = await this.requestWithMetadata<T>(url, init, options);
    return response.data;
  }

  private async requestWithMetadata<T>(url: string, init: RequestInit, options?: RequestOptions): Promise<ApiResponse<T>> {
    const token = this.options.getToken?.();
    const organizationId = this.options.getOrganizationId?.();
    const response = await this.fetcher(url, {
      ...init,
      ...(options?.signal ? { signal: options.signal } : {}),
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
