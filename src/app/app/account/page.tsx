import { redirect } from "next/navigation";

/** The old Account page moved into Settings. Kept so existing links and bookmarks still work. */
export default function Account() {
  redirect("/app/settings/security");
}
