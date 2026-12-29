// 🔐 Auth layout — premium centered shell with ambient background
import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-ink-950 px-4 py-10 sm:py-14">
      {/* Ambient backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="bg-mesh-hero absolute inset-0 opacity-90" />
        <div className="bg-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_70%_55%_at_50%_35%,black,transparent)]" />
        <div className="absolute -bottom-24 left-1/2 h-72 w-[680px] -translate-x-1/2 rounded-full bg-fuchsia-600/10 blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-7 flex flex-col items-center text-center">
          <Logo href="/" size="lg" glow />
          <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-zinc-500">
            One link · Every platform · Zero lock-in
          </p>
        </div>

        {children}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-zinc-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
            AES-256 encrypted
          </span>
          <span aria-hidden className="text-zinc-800">·</span>
          <Link href="/privacy" className="transition-colors hover:text-zinc-400">
            Privacy
          </Link>
          <span aria-hidden className="text-zinc-800">·</span>
          <Link href="/terms" className="transition-colors hover:text-zinc-400">
            Terms
          </Link>
          <span aria-hidden className="text-zinc-800">·</span>
          <Link href="/" className="transition-colors hover:text-zinc-400">
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
