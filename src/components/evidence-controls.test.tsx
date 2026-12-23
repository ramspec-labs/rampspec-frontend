import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EvidenceControls } from "./evidence-controls";
import type { EvidenceArtifact } from "@/lib/domain/types";

const mockArtifact: EvidenceArtifact = {
  id: "ev-1",
  filename: "request-001.json",
  kind: "request",
  sealed: true,
  provenance: {
    network: "mainnet",
    manifestVersion: "1.0.0",
    verificationTime: "2026-09-14T10:44:00Z",
    sourceIdentifier: "src-abc123",
  },
};

describe("EvidenceControls", () => {
  it("renders with artifacts", () => {
    render(<EvidenceControls artifacts={[mockArtifact]} />);
    expect(screen.getByText("request-001.json")).toBeInTheDocument();
  });

  it("displays provenance", () => {
    render(<EvidenceControls artifacts={[mockArtifact]} />);
    expect(screen.getByText("Mainnet")).toBeInTheDocument();
  });
});
