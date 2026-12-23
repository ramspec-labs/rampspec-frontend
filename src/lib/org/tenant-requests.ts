/**
 * Race-safe coordination for requests and cached data that belong to an
 * organization. Every request is bound to the organization and generation that
 * were active when it started. Switching organizations aborts in-flight
 * requests, advances the generation, and invalidates cached responses so a
 * slow response from the previous tenant can never be applied.
 */
export type TenantRequestGuard = {
  readonly organizationId: string;
  readonly generation: number;
  readonly signal: AbortSignal;
};

export class TenantRequestCoordinator {
  private generation = 0;
  private organizationId: string;
  private controller = new AbortController();
  private readonly cache = new Map<string, unknown>();

  constructor(organizationId: string) {
    this.organizationId = organizationId;
  }

  /** The organization that is currently authoritative. */
  get currentOrganizationId(): string {
    return this.organizationId;
  }

  /** Monotonic generation; increments on every organization switch. */
  get currentGeneration(): number {
    return this.generation;
  }

  /**
   * Switch the active organization. Returns `false` and changes nothing when
   * the target is already active. Otherwise every in-flight request is
   * aborted, the generation advances so stale callbacks fail their freshness
   * check, and the tenant cache is cleared.
   */
  switchTo(organizationId: string): boolean {
    if (!organizationId || organizationId === this.organizationId) return false;
    this.organizationId = organizationId;
    this.generation += 1;
    this.controller.abort();
    this.controller = new AbortController();
    this.cache.clear();
    return true;
  }

  /** Start a request bound to the active organization and generation. */
  begin(): TenantRequestGuard {
    return {
      organizationId: this.organizationId,
      generation: this.generation,
      signal: this.controller.signal,
    };
  }

  /**
   * Whether a guard still refers to the authoritative organization and
   * generation and its request has not been aborted. Callers must check this
   * before applying any response to state.
   */
  isCurrent(guard: TenantRequestGuard): boolean {
    return (
      !guard.signal.aborted &&
      guard.generation === this.generation &&
      guard.organizationId === this.organizationId
    );
  }

  /** Store a response only if it was produced for the active tenant. */
  remember<T>(guard: TenantRequestGuard, key: string, value: T): boolean {
    if (!this.isCurrent(guard)) return false;
    this.cache.set(`${guard.organizationId}:${guard.generation}:${key}`, value);
    return true;
  }

  /** Read a cached response for the active tenant only. */
  recall<T>(key: string): T | undefined {
    return this.cache.get(`${this.organizationId}:${this.generation}:${key}`) as T | undefined;
  }

  /** Abort in-flight requests, e.g. when the provider unmounts. */
  dispose(): void {
    this.controller.abort();
    this.cache.clear();
  }
}
