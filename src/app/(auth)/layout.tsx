import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-4 sm:px-10 py-8">
        <Link href="/"><Logo /></Link>
        <div className="flex-1 grid place-items-center py-12">
          <div className="w-full max-w-[380px]">{children}</div>
        </div>
        <div className="text-[12px] text-faint flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> Passwords are hashed with scrypt. Sessions are signed and HTTP-only.</div>
      </div>
      <div className="hidden lg:flex relative bg-night text-white overflow-hidden p-14 flex-col justify-end">
        <div className="absolute inset-0 grid-bg" aria-hidden />
        <div className="absolute top-20 -right-20 size-[520px] rounded-full bg-brand/35 blur-[130px]" aria-hidden />
        <blockquote className="relative max-w-lg">
          <p className="display italic text-[40px] leading-[1.1]">&ldquo;We replaced three spreadsheets and a rigid off-the-shelf CRM in one afternoon.&rdquo;</p>
          <footer className="mt-6 text-white/60 text-sm">What we want every customer to say. Let&rsquo;s make yours.</footer>
        </blockquote>
      </div>
    </div>
  );
}
