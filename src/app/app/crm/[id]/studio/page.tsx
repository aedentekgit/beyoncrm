import { redirect } from "next/navigation";

/** Code Studio now lives in the builder, next to the AI chat. */
export default async function Studio({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/build/${encodeURIComponent(id)}?pane=studio`); // the builder falls back to chat when Code Studio is hidden
}
