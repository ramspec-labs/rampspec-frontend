"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useOptionalOrganization } from "@/components/organization-context";
import { capabilitiesFor } from "@/lib/auth/capabilities";
import {
  recoveryLinksFor,
  safeCorrelationId,
} from "@/lib/navigation/recovery";

/**
 * Capability-aware recovery actions for not-found and route-error pages.
 * The requested route is used only to pick the nearest collection; it is
 * never rendered, and every href is a fixed same-origin destination.
 */
export function RecoveryLinks({
  correlationId,
}: {
  correlationId?: string | null;
}) {
  const pathname = usePathname();
  const organization = useOptionalOrganization();
  const capabilities = organization
    ? capabilitiesFor([organization.current.role])
    : null;
  const links = recoveryLinksFor(pathname, capabilities);
  const reference = safeCorrelationId(correlationId);

  return (
    <div className="space-y-4">
      <nav aria-label="Recovery options">
        <ul className="flex flex-wrap justify-center gap-2">
          {links.map((link, index) => (
            <li key={link.href}>
              <Button asChild variant={index === 0 ? "default" : "secondary"}>
                <Link href={link.href}>{link.label}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </nav>
      {reference && (
        <p className="text-xs text-muted">
          Reference: <span className="font-mono">{reference}</span>
        </p>
      )}
    </div>
  );
}
