"use client";

import { AppShell } from "@/components/app-shell";
import { SettingsGuard } from "@/components/settings-guard";
import { StatusBadge } from "@/components/ui/status-badge";
import { useOrganization } from "@/components/organization-context";

const members = [
  {
    name: "Ada Lovelace",
    email: "ada@acme.test",
    role: "owner",
    state: "active",
  },
  {
    name: "Grace Hopper",
    email: "grace@acme.test",
    role: "operator",
    state: "active",
  },
  {
    name: "Pending invite",
    email: "sam@acme.test",
    role: "viewer",
    state: "pending",
  },
];

function TeamPageContent() {
  return (
    <AppShell
      title="Team and service accounts"
      description="Manage organization access with role and ownership safeguards."
    >
      <div className="flex justify-end">
        <button className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-white">
          Invite member
        </button>
      </div>
      <div className="mt-4 space-y-3">
        {members.map((member) => (
          <article
            key={member.email}
            className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-surface p-5 shadow-panel"
          >
            <div>
              <h2 className="font-semibold">{member.name}</h2>
              <p className="mt-1 text-sm text-muted">{member.email}</p>
            </div>
            <span className="capitalize text-sm">{member.role}</span>
            <StatusBadge
              status={member.state === "active" ? "success" : "warning"}
            >
              {member.state}
            </StatusBadge>
            <button className="rounded-md border border-line px-3 py-2 text-sm font-semibold">
              Manage
            </button>
          </article>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted">
        The last organization owner cannot be removed or downgraded.
      </p>
    </AppShell>
  );
}

export default function TeamPage() {
  const { current } = useOrganization();

  return (
    <SettingsGuard roles={[current.role]}>
      <TeamPageContent />
    </SettingsGuard>
  );
}
