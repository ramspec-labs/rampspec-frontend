export default function ReleaseCompatibilityGuidance() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-6 py-10">
      <h1 className="text-2xl font-bold">Release compatibility guidance</h1>
      <p>Check the frontend release manifest and compatibility matrix for supported API versions.</p>
      <p>Compare the deployed API version at its /version endpoint with those supported versions. Deploy a compatible frontend and backend release together, then reload the overview to confirm compatibility.</p>
      <a href="/" className="font-semibold text-accent underline">Return to overview</a>
    </main>
  );
}
