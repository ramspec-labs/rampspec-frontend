"use client";

import type { ReactNode } from "react";
import { can } from "@/lib/auth/capabilities";
import type { Role } from "@/lib/auth/session";
import { DeniedState } from "./feedback-state";
import { AppShell } from "./app-shell";

export function SettingsGuard({
  roles,
  children,
}: {
  roles: Role[];
  children: ReactNode;
}) {
  const hasAccess = can(roles, "settings:write");

  if (!hasAccess) {
    return (
      <AppShell
        title="Settings"
        description="Manage organization configuration and policies."
      >
        <DeniedState
          title="Access restricted"
          description="Your organization role does not allow access to settings. Only owners and admins can manage settings."
        />
      </AppShell>
    );
  }

  return children;
}
