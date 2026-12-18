"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Organization } from "@/lib/org/types";
import { clearTenantCaches } from "@/lib/org/tenant-cache";

type OrganizationContextValue = {
  organizations: Organization[];
  current: Organization;
  select: (id: string) => void;
  /**
   * Incremented on every confirmed organization switch after the previous
   * organization's tenant caches are cleared, so consumers can discard
   * visible state that was loaded for the previous organization.
   */
  cacheGeneration: number;
};

const OrganizationContext = createContext<OrganizationContextValue | null>(null);

export function OrganizationProvider({
  organizations,
  children,
}: {
  organizations: Organization[];
  children: ReactNode;
}) {
  const [currentId, setCurrentId] = useState(organizations[0]?.id ?? "");
  const [cacheGeneration, setCacheGeneration] = useState(0);
  const current =
    organizations.find((org) => org.id === currentId) ?? organizations[0];
  if (!current) throw new Error("At least one organization is required");

  const select = useCallback(
    (id: string) => {
      // Only a confirmed switch to an organization the user belongs to
      // clears caches. Selecting the current organization, or an unknown
      // (unauthorized) id, changes nothing and clears nothing.
      if (id === current.id) return;
      if (!organizations.some((org) => org.id === id)) return;
      // Tab-scoped storage only: another browser context keeps its own
      // session storage, and allowlisted clearing leaves tenant-neutral
      // public release metadata and secret storage untouched.
      clearTenantCaches(
        typeof window === "undefined" ? null : window.sessionStorage,
        current.id,
      );
      setCacheGeneration((generation) => generation + 1);
      setCurrentId(id);
    },
    [current.id, organizations],
  );

  const value = useMemo(
    () => ({ organizations, current, select, cacheGeneration }),
    [organizations, current, select, cacheGeneration],
  );
  return (
    <OrganizationContext.Provider value={value}>
      {children}
    </OrganizationContext.Provider>
  );
}

export function useOrganization() {
  const value = useContext(OrganizationContext);
  if (!value)
    throw new Error("useOrganization must be used within OrganizationProvider");
  return value;
}

export function useOptionalOrganization() {
  return useContext(OrganizationContext);
}
