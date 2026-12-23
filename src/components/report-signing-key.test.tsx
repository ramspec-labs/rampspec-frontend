// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportSigningKey } from "./report-signing-key";

afterEach(cleanup);

describe("ReportSigningKey", () => {
  it("shows the safe key identifier and algorithm for reviewers", () => {
    render(
      <ReportSigningKey
        metadata={{
          keyId: "rampspec-report-signing-2026-09",
          algorithm: "Ed25519",
        }}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Report signing key" }),
    ).toBeTruthy();
    expect(screen.getByText("Key identifier")).toBeTruthy();
    expect(
      screen.getByText("rampspec-report-signing-2026-09"),
    ).toBeTruthy();
    expect(screen.getByText("Algorithm")).toBeTruthy();
    expect(screen.getByText("Ed25519")).toBeTruthy();
  });

  it("never renders secret material from the payload", () => {
    const { container } = render(
      <ReportSigningKey
        metadata={{
          keyId: "key-1",
          algorithm: "ES256",
          privateKey: "super-secret-value",
          secret: "another-secret-value",
        }}
      />,
    );

    expect(screen.getByText("key-1")).toBeTruthy();
    expect(container.textContent).not.toContain("super-secret-value");
    expect(container.textContent).not.toContain("another-secret-value");
  });

  it("shows an unavailable state for missing or invalid metadata", () => {
    const { rerender } = render(<ReportSigningKey metadata={undefined} />);
    expect(screen.getByRole("status").textContent).toContain(
      "Signing key metadata is unavailable",
    );

    rerender(
      <ReportSigningKey
        metadata={{ keyId: "private-key-material", algorithm: "none" }}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Signing key metadata is unavailable",
    );
    expect(screen.queryByText(/private-key-material/)).toBeNull();
  });
});
