export default function ProductionGate() {
  return (
    <main className="production-gate" role="alert">
      <h1>Banking services are not configured</h1>
      <p>This frontend demo is disabled outside development. Connect and security-test the approved banking APIs before deployment.</p>
    </main>
  );
}
