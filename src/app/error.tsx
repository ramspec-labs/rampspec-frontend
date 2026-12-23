"use client";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/feedback-state";
import { RecoveryLinks } from "@/components/recovery-links";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // The error message and requested route are never rendered; only a
  // validated correlation reference is preserved for support.
  return (
    <main className="min-h-screen bg-canvas p-8">
      <ErrorState
        title="Workspace unavailable"
        description="The workspace could not be loaded. Retry the request, use a recovery link, or contact an administrator if it continues."
        action={
          <div className="space-y-4">
            <Button onClick={reset}>Retry</Button>
            <RecoveryLinks correlationId={error.digest} />
          </div>
        }
      />
    </main>
  );
}
