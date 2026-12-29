// 🔍 Root 404 — branded not-found page
import { ArrowRight, Compass, Home } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";

export default function RootNotFound() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-ink-950 px-5 py-14 text-center">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="bg-mesh-hero absolute inset-0 opacity-80" />
        <div className="bg-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_65%_55%_at_50%_45%,black,transparent)]" />
        <div className="absolute left-1/2 top-1/3 h-72 w-[520px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[120px]" />
      </div>

      <div className="relative mb-8">
        <Logo href="/" size="md" />
      </div>

      <div className="glass relative w-full max-w-md rounded-3xl p-8 sm:p-10">
        <p className="font-display text-7xl font-bold tracking-tight text-white/[0.08] sm:text-8xl">
          404
        </p>
        <div className="-mt-5 flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-violet-400/25 bg-gradient-to-br from-violet-500/25 to-fuchsia-500/15 text-violet-200 shadow-[0_0_40px_-10px_rgba(139,92,246,0.8)]">
            <Compass className="h-7 w-7" />
          </div>
        </div>
        <h1 className="mt-6 font-display text-2xl font-bold text-white">Page not found</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
          This page doesn&apos;t exist — the URL may be mistyped or the page may have moved.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-2.5 min-[380px]:flex-row">
          <Link href="/" className="btn-primary h-11 px-5 text-sm">
            <Home className="h-4 w-4" /> Back home
          </Link>
          <Link href="/#playground" className="btn-secondary h-11 px-5 text-sm">
            Explore themes
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <p className="relative mt-6 text-xs text-zinc-600">
        Looking for a creator page? Visit{" "}
        <span className="font-mono text-zinc-400">linkforge.page/&lt;username&gt;</span>
      </p>
    </div>
  );
}
