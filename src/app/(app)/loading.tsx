export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-label="Loading">
      <div className="h-28 rounded-3xl bg-line" />
      <div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl bg-line" />)}</div>
      <div className="h-72 rounded-2xl bg-line" />
    </div>
  );
}
