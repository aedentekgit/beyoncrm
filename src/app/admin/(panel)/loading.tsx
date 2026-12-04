/**
 * Shown the instant you click a link in the admin sidebar, while the next page renders, so the
 * console never seems to freeze. Shapes roughly match a page: title, a band, two panels.
 */
export default function Loading() {
  const bar = "rounded-lg bg-[#e6e9f0] animate-pulse motion-reduce:animate-none";
  return (
    <div className="delayed-in" role="status" aria-live="polite" aria-label="Loading">
      <div className={`${bar} h-7 w-48`} />
      <div className={`${bar} h-4 w-80 mt-3`} />
      <div className={`${bar} h-[116px] w-full mt-8 !rounded-2xl`} />
      <div className="mt-6 grid lg:grid-cols-[1.55fr_1fr] gap-6">
        <div className={`${bar} h-56 !rounded-2xl`} />
        <div className={`${bar} h-56 !rounded-2xl`} />
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
