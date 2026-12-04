import { requireUser } from "@/lib/auth";

export const metadata = { title: "AI builder" };

/** The full-screen CRM builder: its own menu, chat and preview, without the dashboard sidebar. */
export default async function BuildLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/build");
  return <div className="dash">{children}</div>;
}
