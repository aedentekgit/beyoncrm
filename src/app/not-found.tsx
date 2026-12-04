import { LinkButton } from "@/components/ui";
export default function NotFound() {
  return (
    <div className="min-h-screen grid place-items-center px-4 text-center">
      <div>
        <div className="display italic text-[72px] leading-none">404</div>
        <p className="text-muted mt-3">This page doesn&rsquo;t exist.</p>
        <LinkButton href="/" className="mt-6">Back home</LinkButton>
      </div>
    </div>
  );
}
