/** Runs once when the server starts: begins the background jobs (see src/lib/jobs.ts). */
export async function register() {
  // NEXT_RUNTIME is inlined at build time, so the edge bundle drops this import.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startJobs } = await import("./lib/jobs");
    startJobs();
  }
}
