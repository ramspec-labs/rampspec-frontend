import { FindingDetail } from "@/components/finding-detail";
import { findings } from "@/lib/domain/fixtures";

export default async function FindingPage({
  params,
}: {
  params: Promise<{ reportId: string; findingId: string }>;
}) {
  const { reportId, findingId } = await params;
  return (
    <FindingDetail
      reportId={reportId}
      findingId={findingId}
      findings={findings}
    />
  );
}
