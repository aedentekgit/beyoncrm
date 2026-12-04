import { redirect } from "next/navigation";

// The builder now lives in the full-screen AI builder workspace.
export default async function BuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/build/${id}`);
}
