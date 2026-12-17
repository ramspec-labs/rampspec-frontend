import type { ApiClient } from "@/lib/api/client";
import type { OrganizationPolicy, PolicyConflict } from "./types";

export async function getPolicies(client: ApiClient): Promise<OrganizationPolicy[]> {
  return client.get<OrganizationPolicy[]>("/v1/organization/policies");
}

export async function updatePolicy(
  client: ApiClient,
  type: string,
  value: string,
  currentVersion: string,
  idempotencyKey: string,
): Promise<{ data: OrganizationPolicy; conflict?: PolicyConflict }> {
  const response = await client.postWithMetadata(
    "/v1/organization/policies/update",
    { type, value, version: currentVersion },
    idempotencyKey,
  );

  // Check if response indicates a conflict (409)
  if (response.headers.status === 409) {
    const conflictData = response.data as unknown as { policy: OrganizationPolicy; conflict: PolicyConflict };
    return {
      data: conflictData.policy,
      conflict: conflictData.conflict,
    };
  }

  return {
    data: response.data as OrganizationPolicy,
  };
}
