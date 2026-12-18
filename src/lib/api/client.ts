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

type CacheEntry = { data: unknown; expiresAt: number };

export class ApiClient {
  private readonly fetcher: typeof fetch;
  private readonly cache = new Map<string, CacheEntry>();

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

  private cacheKeyFor(url: string): string | null {
    const ttl = this.options.cacheTtlMs ?? 0;
    if (!Number.isFinite(ttl) || ttl <= 0) return null;
    const organizationId = this.options.getOrganizationId?.();
    if (!organizationId) return null;
    // The resource segment is bounded; very long URLs are not cached.
    return tenantCacheKey(organizationId, `api:get:${url}`);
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
