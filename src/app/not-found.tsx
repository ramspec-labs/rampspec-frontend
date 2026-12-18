import { ErrorState } from "@/components/feedback-state";
import { RecoveryLinks } from "@/components/recovery-links";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-canvas p-8">
      <ErrorState
        title="Page not found"
        description="The requested workspace page does not exist or is not available to your organization. Use a recovery link to continue."
        action={<RecoveryLinks />}
      />
    </main>
  );
}
