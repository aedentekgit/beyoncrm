import { Loader2 } from "lucide-react";

/** Shown instantly while a hosted CRM page renders. */
export default function Loading() {
  return (
    <div className="min-h-dvh flex items-center justify-center text-muted delayed-in" role="status" aria-live="polite" aria-label="Loading">
      <Loader2 className="size-5 animate-spin" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
