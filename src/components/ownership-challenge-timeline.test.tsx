import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { OwnershipChallengeTimeline } from "./ownership-challenge-timeline";
import type { OwnershipChallenge } from "@/lib/domain/types";

describe("OwnershipChallengeTimeline", () => {
  it("displays loading state", () => {
    render(
      <OwnershipChallengeTimeline challenges={[]} isLoading={true} />,
    );
    expect(screen.getByText("Loading challenge history")).toBeInTheDocument();
  });

  it("displays empty state when no challenges exist", () => {
    render(<OwnershipChallengeTimeline challenges={[]} />);
    expect(screen.getByText("No challenge history")).toBeInTheDocument();
    expect(
      screen.getByText("No ownership challenges have been initiated for this target yet."),
    ).toBeInTheDocument();
  });

  it("displays unauthorized state", () => {
    render(
      <OwnershipChallengeTimeline challenges={[]} isUnauthorized={true} />,
    );
    expect(screen.getByText("Access denied")).toBeInTheDocument();
    expect(
      screen.getByText(
        "You do not have permission to view the challenge history for this target.",
      ),
    ).toBeInTheDocument();
  });

  it("displays error state with message", () => {
    const errorMessage = "Failed to fetch challenge history";
    render(
      <OwnershipChallengeTimeline
        challenges={[]}
        error={errorMessage}
      />,
    );
    expect(screen.getByText("Error loading history")).toBeInTheDocument();
    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it("displays stale data warning", () => {
    const challenges: OwnershipChallenge[] = [
      {
        id: "ch-1",
        targetId: "tgt-1",
        status: "verified",
        timestamp: "2026-09-10T14:00:00Z",
      },
    ];
    render(
      <OwnershipChallengeTimeline
        challenges={challenges}
        isStale={true}
      />,
    );
    expect(
      screen.getByText("This history may be stale. Refresh to see the latest status."),
    ).toBeInTheDocument();
  });

  it("displays challenge history with status badges", () => {
    const challenges: OwnershipChallenge[] = [
      {
        id: "ch-1",
        targetId: "tgt-1",
        status: "pending",
        timestamp: "2026-09-10T14:00:00Z",
        transitionReason: "Challenge initiated",
      },
      {
        id: "ch-2",
        targetId: "tgt-1",
        status: "verified",
        timestamp: "2026-09-10T14:15:00Z",
        transitionReason: "Ownership proof validated",
      },
    ];
    render(
      <OwnershipChallengeTimeline challenges={challenges} />,
    );

    expect(screen.getByText("pending")).toBeInTheDocument();
    expect(screen.getByText("verified")).toBeInTheDocument();
    expect(screen.getByText("Challenge initiated")).toBeInTheDocument();
    expect(screen.getByText("Ownership proof validated")).toBeInTheDocument();
  });

  it("displays challenge without transition reason", () => {
    const challenges: OwnershipChallenge[] = [
      {
        id: "ch-1",
        targetId: "tgt-1",
        status: "pending",
        timestamp: "2026-09-10T14:00:00Z",
      },
    ];
    render(
      <OwnershipChallengeTimeline challenges={challenges} />,
    );

    expect(screen.getByText("pending")).toBeInTheDocument();
    // Should not throw errors when transitonReason is missing
  });

  it("displays failed status challenges", () => {
    const challenges: OwnershipChallenge[] = [
      {
        id: "ch-1",
        targetId: "tgt-1",
        status: "pending",
        timestamp: "2026-09-10T13:00:00Z",
      },
      {
        id: "ch-2",
        targetId: "tgt-1",
        status: "failed",
        timestamp: "2026-09-10T13:30:00Z",
        transitionReason: "Proof validation failed",
      },
    ];
    render(
      <OwnershipChallengeTimeline challenges={challenges} />,
    );

    expect(screen.getByText("failed")).toBeInTheDocument();
    expect(screen.getByText("Proof validation failed")).toBeInTheDocument();
  });

  it("formats timestamps correctly", () => {
    const challenges: OwnershipChallenge[] = [
      {
        id: "ch-1",
        targetId: "tgt-1",
        status: "verified",
        timestamp: "2026-09-10T14:00:00Z",
      },
    ];
    render(
      <OwnershipChallengeTimeline challenges={challenges} />,
    );

    // Check that a date string is rendered (exact format may vary by locale)
    const timeElement = screen.getByText(/Sep 10/);
    expect(timeElement).toBeInTheDocument();
  });
});
