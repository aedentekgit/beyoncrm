import { redirect } from "next/navigation";

// Creating a CRM now starts from the home screen.
export default function NewCrm() {
  redirect("/build");
}
