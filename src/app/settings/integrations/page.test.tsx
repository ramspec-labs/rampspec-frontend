// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IntegrationsPage from "./page";
import { OrganizationProvider } from "@/components/organization-context";
import type { Organization } from "@/lib/org/types";

const orgs: Organization[] = [
  { id: "org-a", name: "Acme Labs", slug: "acme", role: "owner" },
  { id: "org-b", name: "Beta Works", slug: "beta", role: "operator" },
];

function Shell() {
  return <OrganizationProvider organizations={orgs}><IntegrationsPage /></OrganizationProvider>;
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("IntegrationsPage webhook test", () => {
  it("shows delivered outcome with a redacted safe summary", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({
      outcome: "delivered",
      delivered: true,
      signature: "verified",
      deliveryId: "dlv_789",
      event: "evidence.verified",
      attempt: 1,
      endpointUrl: "https://user:topsecret@hooks.example.test/private?token=abc",
      statusCode: 202,
      durationMs: 132,
      secret: "whsec_x",
      payload: { body: "private proof payload body" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<Shell />);

    expect(screen.getByText("Attempt: Not run")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));

    await screen.findByText("Test delivery succeeded and the signature was accepted.");
    expect(screen.getByText("Attempt: Delivered")).toBeTruthy();
    expect(screen.getByText("dlv_789")).toBeTruthy();
    expect(screen.getByText("hooks.example.test")).toBeTruthy();
    expect(screen.getByText("132 ms")).toBeTruthy();

    const [, init] = fetchMock.mock.calls[0];
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:4000/v1/integrations/github/webhook-test");
    expect(init.headers["X-RampSpec-Organization"]).toBe("org-a");
    expect(JSON.parse(init.body)).toEqual({ organizationId: "org-a" });

    const text = document.body.textContent ?? "";
    expect(text).not.toContain("topsecret");
    expect(text).not.toContain("private proof payload body");
    expect(text).not.toContain("token=abc");
  });

  it("shows the attempt in progress while the request is pending", async () => {
    let resolve!: (response: Response) => void;
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => new Promise<Response>((done) => { resolve = done; })));
    render(<Shell />);
    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));
    expect(screen.getByRole("button", { name: "Testing webhook…" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("Attempt: In progress")).toBeTruthy();
    expect(screen.getByText("Sending a signed test delivery…")).toBeTruthy();

    await act(async () => {
      resolve(jsonResponse({ outcome: "delivered", delivered: true, signature: "verified" }));
    });
    await screen.findByText("Attempt: Delivered");
    expect((screen.getByRole("button", { name: "Test webhook" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("reports a rejected signature", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
      outcome: "signature_rejected",
      delivered: false,
      signature: "rejected",
      statusCode: 401,
    })));
    render(<Shell />);
    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));
    await screen.findByText("Attempt: Signature rejected");
    expect(screen.getByText(/rejected the delivery signature/)).toBeTruthy();
    expect(screen.getByText("401")).toBeTruthy();
  });

  it("reports a timed-out delivery", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("The operation timed out", "TimeoutError")));
    render(<Shell />);
    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));
    await screen.findByText("Attempt: Timed out");
    expect(screen.getByText("The webhook test timed out before the endpoint responded.")).toBeTruthy();
  });

  it("reports an unavailable integration service", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ title: "Unavailable", status: 503, type: "about:blank" }, 503)));
    render(<Shell />);
    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));
    await screen.findByText("Attempt: Unavailable");
    expect(screen.getByText(/could not reach the endpoint/)).toBeTruthy();
  });

  it("reports unauthorized attempts without leaking server detail", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({
      title: "Forbidden",
      status: 403,
      type: "about:blank",
      detail: "organization org-secret denied",
    }, 403)));
    render(<Shell />);
    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));
    await screen.findByText("Attempt: Unauthorized");
    expect(screen.getByText(/do not have permission to test webhooks/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("org-secret");
  });

  it("cancels in-flight tests and drops previous results when the organization switches", async () => {
    let resolve!: (response: Response) => void;
    let capturedSignal: AbortSignal | undefined;
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      capturedSignal = init.signal ?? undefined;
      return new Promise<Response>((done) => { resolve = done; });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<Shell />);

    fireEvent.click(screen.getByRole("button", { name: "Test webhook" }));
    expect(screen.getByText("Attempt: In progress")).toBeTruthy();

    act(() => fireEvent.change(screen.getByLabelText("Organization"), { target: { value: "org-b" } }));
    await waitFor(() => expect(screen.getByText("Attempt: Not run")).toBeTruthy());
    expect(document.body.textContent).not.toContain("Sending a signed test delivery");

    await act(async () => {
      resolve(jsonResponse({
        outcome: "delivered",
        delivered: true,
        signature: "verified",
        deliveryId: "dlv_from_org_a",
      }));
    });
    await waitFor(() => expect(screen.getByText("Attempt: Not run")).toBeTruthy());
    expect(document.body.textContent).not.toContain("dlv_from_org_a");
  });

  it("exposes a live status region and describes the test control", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ outcome: "delivered", delivered: true, signature: true })));
    render(<Shell />);
    const button = screen.getByRole("button", { name: "Test webhook" });
    expect(button.getAttribute("aria-describedby")).toBe("webhook-test-status");
    const status = screen.getByText("Webhook test outcome").closest('[role="status"]');
    expect(status?.getAttribute("aria-live")).toBe("polite");
  });
});
