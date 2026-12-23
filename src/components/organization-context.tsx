"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Organization } from "@/lib/org/types";
import { TenantRequestCoordinator, type TenantRequestGuard } from "@/lib/org/tenant-requests";

export type OrganizationContextValue = {
  organizations: Organization[];
  current: Organization;
  /** Switch the active organization. Unknown ids are ignored. */
  select: (id: string) => void;
  /** True from the moment of a switch until new-tenant data is authoritative. */
  switching: boolean;
  /** Monotonic generation; increments on every organization switch. */
  generation: number;
  /** Bind an in-flight request to the active organization and generation. */
  beginRequest: () => TenantRequestGuard;
  /** Whether a guard still belongs to the active organization. */
  isCurrentRequest: (guard: TenantRequestGuard) => boolean;
  /** Cache a response for the active tenant; stale responses are dropped. */
  remember: <T>(guard: TenantRequestGuard, key: string, value: T) => boolean;
  /** Read a cached response for the active tenant only. */
  recall: <T>(key: string) => T | undefined;
  /** Mark the new tenant's data authoritative, ending the switching state. */
  markAuthoritative: (generation: number) => void;
};

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({ organizations, children }: { organizations: Organization[]; children: ReactNode }) {
  const [currentId, setCurrentId] = useState(organizations[0]?.id ?? "");
  const [generation, setGeneration] = useState(0);
  const [switching, setSwitching] = useState(false);
  const coordinatorRef = useRef<TenantRequestCoordinator | null>(null);
  if (!coordinatorRef.current) coordinatorRef.current = new TenantRequestCoordinator(organizations[0]?.id ?? "");

  const current = organizations.find((org) => org.id === currentId) ?? organizations[0];
  if (!current) throw new Error("At least one organization is required");

  useEffect(() => {
    const coordinator = coordinatorRef.current;
    return () => coordinator?.dispose();
  }, []);

  // A membership change can remove the active organization. Follow the
  // provider's fallback so context consumers never keep a stale tenant.
  useEffect(() => {
    if (current.id !== currentId) {
      coordinatorRef.current?.switchTo(current.id);
      setCurrentId(current.id);
      setGeneration(coordinatorRef.current?.currentGeneration ?? 0);
      setSwitching(true);
    }
  }, [current.id, currentId]);

  const select = useCallback((id: string) => {
    const coordinator = coordinatorRef.current;
    if (!coordinator) return;
    if (!organizations.some((org) => org.id === id)) return;
    if (!coordinator.switchTo(id)) return;
    setCurrentId(id);
    setGeneration(coordinator.currentGeneration);
    setSwitching(true);
  }, [organizations]);

  const beginRequest = useCallback(() => coordinatorRef.current!.begin(), []);
  const isCurrentRequest = useCallback((guard: TenantRequestGuard) => coordinatorRef.current!.isCurrent(guard), []);
  const remember = useCallback(<T,>(guard: TenantRequestGuard, key: string, value: T) => coordinatorRef.current!.remember(guard, key, value), []);
  const recall = useCallback(<T,>(key: string) => coordinatorRef.current!.recall<T>(key), []);
  const markAuthoritative = useCallback((value: number) => {
    const coordinator = coordinatorRef.current;
    if (!coordinator || value !== coordinator.currentGeneration) return;
    setSwitching(false);
  }, []);

  const value = useMemo<OrganizationContextValue>(
    () => ({ organizations, current, select, switching, generation, beginRequest, isCurrentRequest, remember, recall, markAuthoritative }),
    [organizations, current, select, switching, generation, beginRequest, isCurrentRequest, remember, recall, markAuthoritative],
  );
  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}
