export type ReportVersionMetadata = {
  suiteVersion: string;
  schemaVersion: string;
  createdAt: string;
  /** Backend time the report was last verified, when known. */
  verifiedAt?: string;
};

export type VersionCompatibility = {
  isStale: boolean;
  currentSuiteVersion: string;
  currentSchemaVersion: string;
  reportSuiteVersion: string;
  reportSchemaVersion: string;
};
