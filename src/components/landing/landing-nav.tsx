"use client";

// =============================================================================
// Landing navigation — sticky glass header + full-screen mobile drawer
// - Desktop: compact section links with active-section indicator
// - Mobile: accessible hamburger menu (Escape, backdrop, scroll-lock, aria)
// =============================================================================
import { ArrowRight, BookOpen, Menu, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";

const PRIMARY_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#security", label: "Security" },
  { href: "#playground", label: "Playground" },
  { href: "#creators", label: "Creators" },
  { href: "#deploy", label: "Deploy" },
  { href: "#free", label: "Pricing" },
];

const ALL_LINKS = [
  { href: "#features", label: "Features", note: "Everything in the box" },
  { href: "#security", label: "Security", note: "Zero-knowledge by design" },
  { href: "#newsletter", label: "Newsletter", note: "Verified MX + disposable blocking" },
  { href: "#media", label: "Rich Media", note: "Video, audio, PDF & UPI" },
  { href: "#playground", label: "Playground", note: "Try 12 themes live" },
  { href: "#creators", label: "Creators", note: "Built for every niche" },
  { href: "#qr-tool", label: "QR Studio", note: "Vector QR generator" },
  { href: "#calculator", label: "Calculator", note: "Cost savings estimator" },
  { href: "#deploy", label: "Deploy", note: "Any cloud, one click" },
  { href: "#free", label: "Pricing", note: "$0 forever" },
];

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.79 23.39c.6.11.82-.26.82-.58v-2.03c-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.66-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.11-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.63-5.49 5.92.43.38.82 1.11.82 2.24v3.32c0 .32.22.7.82.58A12 12 0 0 0 12 .3z" />
    </svg>
  );
}

export function LandingNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState<string>("");
  const closeRef = useRef<HTMLButtonElement>(null);

  // Elevation on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Active section tracking
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const ids = ALL_LINKS.map((l) => l.href.slice(1));
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(`#${visible.target.id}`);
      },
      { rootMargin: "-35% 0px -55% 0px", threshold: [0, 0.25, 0.5] },
    );
    sections.forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  // Mobile drawer: Escape close + body scroll lock
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const raf = requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(raf);
    };
  }, [open]);

  return (
    <>
      <header
        className={`safe-top sticky top-0 z-50 transition-all duration-300 ${
          scrolled
            ? "border-b border-white/[0.07] bg-ink-950/80 shadow-[0_12px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-5 lg:h-[4.25rem]">
          <Logo href="/" size="md" className="min-w-0" />

          {/* Desktop navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-0.5 lg:flex">
            {PRIMARY_LINKS.map((link) => {
              const isActive = active === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "location" : undefined}
                  className={`relative rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    isActive ? "text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {link.label}
                  <span
                    className={`absolute inset-x-3 -bottom-0.5 h-px rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-opacity ${
                      isActive ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </a>
              );
            })}
            <Link
              href="/docs"
              className="rounded-lg px-3 py-2 text-[13px] font-medium text-zinc-400 transition-colors hover:text-white"
            >
              Docs
            </Link>
            <a
              href="https://github.com/SudhirDevOps1/LinkForge"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkForge on GitHub"
              className="ml-1 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-zinc-400 transition-all hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
            >
              <GithubIcon className="h-4 w-4" />
            </a>
          </nav>

          {/* Desktop + mobile CTA cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/login"
              className="hidden rounded-xl px-3.5 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/5 hover:text-white sm:inline-flex"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="btn-primary h-9 px-3.5 text-[13px] sm:h-10 sm:px-4 sm:text-sm"
            >
              Start free
              <ArrowRight className="hidden h-3.5 w-3.5 sm:block" />
            </Link>
            <button
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={open}
              aria-controls="mobile-landing-nav"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-200 transition-colors hover:bg-white/10 hover:text-white focus-ring lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {open ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Site navigation">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm animate-fade-in"
          />
          <aside
            id="mobile-landing-nav"
            className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col border-l border-white/10 bg-ink-900/95 shadow-[-30px_0_80px_rgba(0,0,0,0.7)] backdrop-blur-2xl animate-pop-in"
          >
            <div className="safe-top flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <Logo href="/" size="sm" />
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-ring"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-4 py-4">
              <p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Explore LinkForge
              </p>
              <ul className="space-y-0.5">
                {ALL_LINKS.map((link) => {
                  const isActive = active === link.href;
                  return (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        onClick={() => setOpen(false)}
                        className={`flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors ${
                          isActive
                            ? "bg-violet-500/15 text-white"
                            : "text-zinc-300 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        <span>
                          <span className="block text-sm font-medium">{link.label}</span>
                          <span className="mt-0.5 block text-[11px] text-zinc-500">{link.note}</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                      </a>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 space-y-1 border-t border-white/[0.07] pt-4">
                <Link
                  href="/docs"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/5 hover:text-white"
                >
                  <BookOpen className="h-4 w-4 text-violet-300" />
                  Documentation & Guides
                </Link>
                <a
                  href="https://github.com/SudhirDevOps1/LinkForge"
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/5 hover:text-white"
                >
                  <GithubIcon className="h-4 w-4 text-violet-300" />
                  Open-source on GitHub
                </a>
              </div>
            </nav>

            <div className="safe-bottom space-y-2.5 border-t border-white/[0.07] p-5">
              <Link
                href="/signup"
                onClick={() => setOpen(false)}
                className="btn-primary h-11 w-full text-sm"
              >
                <Sparkles className="h-4 w-4" />
                Start free — no card needed
              </Link>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="btn-secondary h-11 w-full text-sm"
              >
                Log in to your dashboard
              </Link>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

export function GithubMark({ className }: { className?: string }) {
  return <GithubIcon className={className} />;
}
