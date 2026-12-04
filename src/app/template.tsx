"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** The area of the site the last page belonged to ("" site, "login", "build", "app", "admin", "s"…). */
let lastArea: string | null = null;

/**
 * Fades the page in when you move to another area (site → sign-in → builder → dashboard → admin).
 * Next re-mounts this on every navigation, so moves inside an area skip it: the area's own
 * template animates just its content and its sidebar stays still.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const area = usePathname().split("/")[1] ?? "";
  // Read once per mount (on the server lastArea is always null, so the first paint matches).
  const [animate] = useState(() => typeof window === "undefined" || lastArea !== area);
  useEffect(() => { lastArea = area; }, [area]);
  return <div className={animate ? "page-in" : undefined}>{children}</div>;
}
