"use client";

// =============================================================================
// 🚨 Route error boundary — koi bhi page crash ho to branded recovery UI
// (Next.js isko automatically pakadta hai — scary default screen nahi dikhegi)
// =============================================================================
import { Home, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { LogoMark } from "@/components/logo";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[linkforge] route error:", error);
  }, [error]);

  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-hidden bg-ink-950 px-5 py-14 text-center">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="bg-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_65%_55%_at_50%_45%,black,transparent)]" />
        <div className="absolute left-1/2 top-1/3 h-72 w-[480px] -translate-x-1/2 rounded-full bg-red-600/10 blur-[120px]" />
      </div>

      <div className="relative mb-8">
        <LogoMark size={40} />
      </div>

      <div className="glass relative w-full max-w-md rounded-3xl p-8 sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-red-500/25 bg-red-500/10">
          <TriangleAlert className="h-7 w-7 text-red-300" />
        </div>
        <h1 className="mt-6 font-display text-2xl font-bold text-white">Something went wrong</h1>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-zinc-400">
          We couldn&apos;t load this page. Please try again in a moment — your data is safe.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-[11px] text-zinc-600">ref: {error.digest}</p>
        ) : null}
        <div className="mt-8 flex flex-col justify-center gap-2.5 min-[380px]:flex-row">
          <button type="button" onClick={reset} className="btn-primary h-11 px-5 text-sm focus-ring">
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
          <Link href="/" className="btn-secondary h-11 px-5 text-sm">
            <Home className="h-4 w-4" /> Back home
          </Link>
        </div>
      </div>
    </div>
  );
}
