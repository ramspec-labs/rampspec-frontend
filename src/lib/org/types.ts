export type Organization = { id: string; name: string; slug: string; role: "owner" | "admin" | "operator" | "viewer" };

export type PolicyType = "retention" | "signing" | "release-gate";

export type OrganizationPolicy = {
  type: PolicyType;
  value: string;
  version: string;
  updatedAt: string;
};

export type PolicyConflict = {
  type: PolicyType;
  currentValue: string;
  currentVersion: string;
  staleValue: string;
  staleVersion: string;
  conflictedAt: string;
};
