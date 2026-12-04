/**
 * Shown inside the dashboard while the next page renders. It waits a moment before appearing,
 * so quick pages never flash it, and its shapes roughly match a page: title, text, cards.
 */
export default function Loading() {
  const bar = "rounded-lg bg-[#eceef3] animate-pulse motion-reduce:animate-none";
  return (
    <div className="page-w py-10 delayed-in" role="status" aria-live="polite" aria-label="Loading">
      <div className={`${bar} h-3 w-20`} />
      <div className={`${bar} h-7 w-56 mt-3`} />
      <div className={`${bar} h-4 w-96 max-w-full mt-3`} />
      <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => <div key={i} className={`${bar} h-40 !rounded-2xl`} />)}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
