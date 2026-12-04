"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";

const NAMES: Record<string, [string, string]> = {
  "": ["Platform", "Overview"],
  activity: ["Platform", "Activity"],
  users: ["People", "Users"],
  crms: ["People", "CRMs"],
  integrations: ["Setup", "Integrations"],
  system: ["Setup", "System"],
};

/** A slim bar over every admin page: where you are, and a way back to the public site. */
export function AdminTopbar({ email }: { email: string }) {
  const parts = usePathname().split("/").filter(Boolean).slice(1); // drop "admin"
  const [group, page] = NAMES[parts[0] ?? ""] ?? ["Admin", "Page"];
  const deeper = parts.length > 1;
  return (
    <div className="sticky top-0 z-20 h-14 border-b border-[#e3e7ef] bg-white/80 backdrop-blur-md supports-[backdrop-filter]:bg-white/70">
      <div className="h-full max-w-[1320px] mx-auto px-5 sm:px-8 xl:px-10 flex items-center gap-3">
        <nav aria-label="Breadcrumb" className="min-w-0 flex items-center gap-1.5 text-[13.5px]">
          <span className="max-sm:hidden text-[#8a93a8]">{group}</span>
          <ChevronRight className="max-sm:hidden size-3.5 text-[#c2c8d4]" />
          {deeper ? (
            <>
              <Link href={`/admin/${parts[0]}`} className="text-[#5b647a] hover:text-[#0f1730]">{page}</Link>
              <ChevronRight className="size-3.5 text-[#c2c8d4]" />
              <span className="font-medium text-[#0f1730] truncate">Details</span>
            </>
          ) : (
            <span className="font-medium text-[#0f1730] truncate">{page}</span>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/" target="_blank" className="max-sm:hidden h-8 px-3 rounded-lg border border-[#e3e7ef] bg-white text-[13px] text-[#3b455e] inline-flex items-center gap-1.5 hover:bg-[#f7f8fb] transition-colors">
            Open site <ExternalLink className="size-3.5" />
          </Link>
          <span title={email} className="size-8 rounded-full bg-[#0f1730] text-white grid place-items-center text-[12.5px] font-semibold">{email.slice(0, 1).toUpperCase()}</span>
        </div>
      </div>
    </div>
  );
}
