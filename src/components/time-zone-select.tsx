"use client";
import { useEffect, useState } from "react";
import { TIME_ZONES } from "@/lib/format";

/**
 * Time zone picker. With nothing saved yet, it preselects the browser's own zone (e.g. Asia/Kolkata)
 * and says so, so most people only need to press Save.
 */
export function TimeZoneSelect({ name, saved, id, className }: { name: string; saved?: string; id?: string; className?: string }) {
  const [detected, setDetected] = useState<string>();
  const [value, setValue] = useState(saved ?? "UTC");
  useEffect(() => {
    try {
      // Some browsers still report the old names for a few zones.
      const raw = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const tz = ({ "Asia/Calcutta": "Asia/Kolkata", "Asia/Saigon": "Asia/Ho_Chi_Minh", "Asia/Katmandu": "Asia/Kathmandu" } as Record<string, string>)[raw] ?? raw;
      setDetected(tz);
      if (!saved && tz) setValue(tz);
    } catch {}
  }, [saved]);
  const options = [...new Set([...(saved ? [saved] : []), ...(detected ? [detected] : []), ...TIME_ZONES])];
  return (
    <>
      <select id={id} name={name} value={value} onChange={(e) => setValue(e.target.value)} className={className}>
        {options.map((tz) => <option key={tz} value={tz}>{tz.replace(/_/g, " ")}{tz === detected ? " (this device)" : ""}</option>)}
      </select>
      {!saved && detected && <p className="text-[12px] text-amber mt-1.5">Not saved yet. We picked {detected.replace(/_/g, " ")} from this device; press Save to use it.</p>}
    </>
  );
}
