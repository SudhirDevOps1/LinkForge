// 🏠 Landing Page — LinkForge public homepage
import {
  ArrowRight,
  BarChart3,
  Braces,
  Cloud,
  Database,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  Palette,
  Sparkles,
  Webhook,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Faq } from "@/components/landing/faq";
import {
  Comparison,
  FinalCta,
  HowItWorks,
  StatsBar,
  Testimonials,
} from "@/components/landing/sections";
import { ThemePlayground } from "@/components/landing/theme-playground";
import { CursorGlow, HeroPhone3D, ParticleField } from "@/components/landing/hero-3d";
import { Reveal } from "@/components/landing/anim";
import { THEMES } from "@/lib/themes";
import { HeroClaimBar } from "@/components/landing/hero-claim-bar";
import { SecurityShowcase } from "@/components/landing/security-showcase";
import { NewsletterShowcase } from "@/components/landing/newsletter-showcase";
import { MediaEcosystem } from "@/components/landing/media-ecosystem";
import { CreatorArchetypes } from "@/components/landing/creator-archetypes";
import { LiveQrTool } from "@/components/landing/live-qr-tool";
import { EdgePerformance } from "@/components/landing/edge-performance";
import { CostCalculator } from "@/components/landing/cost-calculator";
import { DeployEcosystem } from "@/components/landing/deploy-ecosystem";
import { GithubMark, LandingNav } from "@/components/landing/landing-nav";

const PROVIDERS = [
  "Neon", "Turso", "Cloudflare D1", "Supabase", "Upstash", "Backblaze B2",
  "Cloudflare R2", "AWS S3", "MinIO", "Vercel", "Netlify", "Railway", "Render",
];

const FEATURES = [
  {
    icon: Database,
    title: "Any database",
    body: "Neon, Turso, Cloudflare D1, Supabase, or local Postgres — switch with a single env variable. Drizzle ORM's unified API works across all.",
    span: "sm:col-span-2",
  },
  {
    icon: Cloud,
    title: "Deploy anywhere",
    body: "Vercel, Cloudflare Pages, Netlify, Railway, Render, or Docker — same codebase, zero configuration changes.",
    span: "",
  },
  {
    icon: HardDrive,
    title: "Any storage",
    body: "Backblaze B2, Cloudflare R2, AWS S3, MinIO, Vercel Blob, or local storage. Presigned uploads built-in.",
    span: "",
  },
  {
    icon: BarChart3,
    title: "Privacy-first analytics",
    body: "Clicks, unique visitors, devices, geo-locations, and referrers — zero cookies, zero raw IP storage.",
    span: "sm:col-span-2",
  },
  {
    icon: Palette,
    title: "12 themes + bento grid",
    body: "From Midnight to Cyber Neon — every pixel customizable. Switch between list and bento layouts in one click.",
    span: "",
  },
  {
    icon: Webhook,
    title: "Webhooks + REST API",
    body: "HMAC-signed webhooks on click events. Complete REST API with personal API keys for third-party integrations.",
    span: "sm:col-span-2",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-ink-950 text-zinc-100">
      <LandingNav />

      {/* Hero */}
      <section className="noise relative isolate overflow-hidden px-4 pb-12 pt-12 text-center sm:px-5 sm:pt-20 lg:pt-24">
        {/* Ambient hero backdrop — scoped to hero so it never paints over the whole page */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-mesh-hero absolute inset-0" />
          <div className="bg-grid absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_75%_60%_at_50%_0%,black,transparent)]" />
        </div>
        <ParticleField />
        <CursorGlow />

        <div className="relative mx-auto max-w-4xl">
          <Reveal>
            <div className="chip chip-violet mx-auto">
              <Sparkles className="h-3.5 w-3.5" />
              Open source · MIT license · Self-host anywhere
            </div>
          </Reveal>
          <Reveal delay={100}>
            <h1 className="mx-auto mt-6 max-w-3xl text-balance font-display text-[2.1rem] font-bold leading-[1.08] tracking-tight min-[380px]:text-[2.45rem] sm:mt-7 sm:text-6xl lg:text-7xl">
              One link.{" "}
              <span className="text-gradient">Every platform.</span>
              <br className="hidden min-[420px]:block" />{" "}
              Zero lock-in.
            </h1>
          </Reveal>
          <Reveal delay={200}>
            <p className="mx-auto mt-5 max-w-xl text-pretty text-[15px] leading-relaxed text-zinc-400 sm:mt-6 sm:text-lg">
              Advanced link-in-bio builder that runs on any database, any cloud, and
              any storage — 100% free, 100% open-source, and sovereign to you.
            </p>
          </Reveal>
          <Reveal delay={300}>
            <div className="mx-auto mt-8 flex max-w-xs flex-col items-stretch justify-center gap-3 min-[420px]:max-w-none min-[420px]:flex-row min-[420px]:items-center sm:mt-9">
              <Link href="/signup" className="btn-primary group h-12 px-7 text-[15px]">
                Build your page
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <a href="#playground" className="btn-secondary h-12 px-7 text-[15px]">
                <Sparkles className="h-4 w-4 text-violet-300" />
                Explore live themes
              </a>
            </div>
          </Reveal>

          {/* 🚀 Interactive Real-Time Username Claim Bar */}
          <Reveal delay={350}>
            <HeroClaimBar />
          </Reveal>
        </div>

        {/* Hero phone mock */}
        <div className="relative mx-auto mt-12 max-w-4xl sm:mt-16">
          <div aria-hidden className="absolute inset-x-16 top-10 h-72 rounded-full bg-violet-600/25 blur-[110px]" />
          <HeroPhone3D />
        </div>
      </section>

      {/* Animated stats */}
      <StatsBar />

      {/* Provider marquee */}
      <section aria-label="Supported cloud and database providers" className="relative z-10 border-y border-white/5 bg-white/[0.02] py-6">
        <div className="mask-fade-x overflow-hidden">
          <div className="flex w-max animate-marquee gap-12 pr-12">
            {[...PROVIDERS, ...PROVIDERS].map((p, i) => (
              <span key={`${p}-${i}`} className="flex items-center gap-2 whitespace-nowrap font-display text-sm font-semibold text-zinc-500">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400/70" />
                {p}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <HowItWorks />

      {/* 🔐 Dual-Layer Zero-Knowledge Security & Privacy Visualizer */}
      <SecurityShowcase />

      {/* Features bento */}
      <section id="features" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-5 sm:py-24">
        <Reveal className="mb-10 max-w-2xl sm:mb-12">
          <p className="eyebrow">Why LinkForge</p>
          <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight sm:text-5xl">
            Enterprise-grade foundations,
            <span className="text-gradient"> hobby-project pricing.</span>
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Every layer — database, storage, hosting, auth and analytics — is yours to
            choose. No vendor lock-in, no hidden limits, no surprise bills.
          </p>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 100} className={f.span}>
              <div className="glass card-lift group relative h-full overflow-hidden rounded-3xl p-6">
                <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/0 blur-3xl transition-all duration-500 group-hover:bg-violet-500/20" />
                <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-400/25 bg-gradient-to-br from-violet-500/25 to-fuchsia-500/15 text-violet-200">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="relative mt-4 font-display text-lg font-semibold">{f.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-zinc-400">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            { icon: Lock, title: "Security hardened", body: "Rate limiting, CSRF protection, strict Zod validation, and hashed IPs." },
            { icon: Globe, title: "Custom domains", body: "bio.yourbrand.com — your own domain with seamless CNAME setup." },
            { icon: KeyRound, title: "Export / Import", body: "Your data belongs to you — export full JSON backups anytime." },
          ].map((f, i) => (
            <Reveal key={f.title} delay={i * 100}>
              <div className="glass card-lift h-full rounded-2xl p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-fuchsia-300">
                    <f.icon className="h-4 w-4" />
                  </span>
                  <h3 className="font-display text-sm font-semibold">{f.title}</h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-zinc-400">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 💌 Built-in Verified Newsletter Engine */}
      <NewsletterShowcase />

      {/* 📱 Supercharged Rich Media Ecosystem */}
      <MediaEcosystem />

      {/* Interactive theme playground */}
      <section id="playground" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 py-20 sm:px-5 sm:py-24">
        <Reveal className="mb-8 text-center sm:mb-10">
          <p className="eyebrow">Interactive demo</p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Try First, Sign Up Later
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
            Switch between all themes and layouts live below — this is the
            exact real-time renderer that powers your bio page.
          </p>
        </Reveal>
        <Reveal delay={150}>
          <ThemePlayground />
        </Reveal>
      </section>

      {/* Themes strip */}
      <section id="themes" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-4 pb-20 sm:px-5 sm:pb-24">
        <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
          <div>
            <p className="eyebrow">12 themes</p>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              A Theme for Every Aesthetic
            </h2>
          </div>
          <Link href="/signup" className="group inline-flex items-center gap-1.5 text-sm font-medium text-violet-300 hover:text-violet-200">
            Explore all themes <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {THEMES.map((theme, i) => (
            <Reveal key={theme.id} delay={(i % 4) * 70}>
              <div className="card-lift group h-full overflow-hidden rounded-2xl border border-white/10 bg-ink-900/60">
                <div className="relative h-24 p-3 sm:h-28" style={{ background: theme.swatch[0] }}>
                  <div className="space-y-1.5">
                    <div className="h-2 w-3/4 rounded-full" style={{ background: theme.swatch[1] }} />
                    <div className="h-2 w-full rounded-full" style={{ background: theme.swatch[1] }} />
                    <div className="h-2 w-5/6 rounded-full" style={{ background: theme.swatch[2] }} />
                  </div>
                  <div className="absolute bottom-2 right-2 h-5 w-5 rounded-full border-2 sm:h-6 sm:w-6" style={{ background: theme.swatch[2], borderColor: theme.swatch[1] }} />
                </div>
                <div className="px-3 py-3 sm:px-3.5">
                  <p className="text-sm font-semibold">{theme.name}</p>
                  <p className="line-clamp-1 text-[11px] text-zinc-500">{theme.description}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 🎭 Creator Archetypes Showcase */}
      <CreatorArchetypes />

      {/* 📲 Interactive Live Vector QR Studio */}
      <LiveQrTool />

      {/* Comparison */}
      <Comparison />

      {/* 💰 Interactive ROI & Cost Savings Calculator */}
      <CostCalculator />

      {/* ⚡ Blazing Speed & Global Edge Architecture */}
      <EdgePerformance />

      {/* Testimonials */}
      <Testimonials />

      {/* Free forever */}
      <section id="free" className="relative z-10 scroll-mt-24 overflow-hidden border-t border-white/5">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-violet-950/40 via-ink-950 to-transparent" />
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[640px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="relative mx-auto max-w-4xl px-4 py-20 text-center sm:px-5 sm:py-24">
          <Reveal>
            <div className="chip chip-emerald mx-auto">
              <Zap className="h-3.5 w-3.5" /> Generous Free Stack — $0/month
            </div>
          </Reveal>
          <Reveal delay={100}>
            <h2 className="mt-6 font-display text-4xl font-bold tracking-tight sm:text-6xl">
              Start with <span className="text-gradient">$0</span> Forever
            </h2>
          </Reveal>
          <Reveal delay={200}>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Neon (0.5 GB) + Turso (1 GB) + D1 (5 GB) + B2 (10 GB) + Vercel/Cloudflare
              free tiers — run your full production application with zero ongoing costs.
              Scale freely or self-host anytime with zero vendor lock-in.
            </p>
          </Reveal>
          <div className="mx-auto mt-10 grid gap-3 text-left sm:grid-cols-3">
            {[
              { icon: Database, label: "Database", value: "Neon / Turso / D1", note: "0.5 – 5 GB free" },
              { icon: HardDrive, label: "Storage", value: "B2 / R2", note: "10 GB free" },
              { icon: Cloud, label: "Hosting", value: "Vercel / CF / Netlify", note: "Generous free tier" },
            ].map((row, i) => (
              <Reveal key={row.label} delay={i * 100}>
                <div className="glass card-lift h-full rounded-2xl p-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/20 bg-violet-500/10 text-violet-200">
                    <row.icon className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{row.label}</p>
                  <p className="mt-1 font-display font-semibold">{row.value}</p>
                  <p className="text-xs text-emerald-300">{row.note}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={150}>
            <Link href="/signup" className="btn-light group mt-12 h-12 px-8 text-[15px]">
              <Braces className="h-4 w-4" />
              Start building — free
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* 🚀 1-Click Deploy & Self-Host Everywhere */}
      <DeployEcosystem />

      {/* FAQ */}
      <section id="faq" className="relative z-10 mx-auto max-w-3xl scroll-mt-24 px-4 py-20 sm:px-5">
        <Reveal className="mb-8 text-center sm:mb-10">
          <p className="eyebrow">FAQ</p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Frequently Asked Questions
          </h2>
        </Reveal>
        <Reveal delay={100}>
          <Faq />
        </Reveal>
      </section>

      {/* Final CTA */}
      <FinalCta />

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-ink-950/80">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-5 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Logo href="/" size="md" />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-500">
              Open-source link-in-bio builder. Any database. Any cloud. Any
              storage. Zero lock-in. Dual-layer AES-256 encrypted.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <a
                href="https://github.com/SudhirDevOps1/LinkForge"
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 px-3.5 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
                aria-label="LinkForge on GitHub"
              >
                <GithubMark className="h-4 w-4" /> GitHub
              </a>
              <a
                href="#playground"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 px-3.5 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-400" /> Themes
              </a>
              <a
                href="#security"
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 px-3.5 text-xs font-medium text-zinc-400 transition-colors hover:border-white/25 hover:text-white"
              >
                <Lock className="h-3.5 w-3.5 text-emerald-400" /> Security
              </a>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Product</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><a href="#security" className="text-zinc-400 transition-colors hover:text-white">Security & Encryption</a></li>
              <li><a href="#newsletter" className="text-zinc-400 transition-colors hover:text-white">Verified Newsletter</a></li>
              <li><a href="#media" className="text-zinc-400 transition-colors hover:text-white">Rich Media & UPI</a></li>
              <li><a href="#features" className="text-zinc-400 transition-colors hover:text-white">Features Bento</a></li>
              <li><a href="#playground" className="text-zinc-400 transition-colors hover:text-white">Live Playground</a></li>
              <li><a href="#creators" className="text-zinc-400 transition-colors hover:text-white">Creator Archetypes</a></li>
              <li><a href="#qr-tool" className="text-zinc-400 transition-colors hover:text-white">Vector QR Studio</a></li>
              <li><a href="#calculator" className="text-zinc-400 transition-colors hover:text-white">Savings Calculator</a></li>
              <li><a href="#deploy" className="text-zinc-400 transition-colors hover:text-white">1-Click Deploy</a></li>
              <li><a href="#performance" className="text-zinc-400 transition-colors hover:text-white">Edge Performance</a></li>
              <li><a href="#free" className="text-zinc-400 transition-colors hover:text-white">Pricing</a></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Resources</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/docs" className="text-zinc-400 transition-colors hover:text-white">Documentation</Link></li>
              <li><Link href="/login" className="text-zinc-400 transition-colors hover:text-white">Log in</Link></li>
              <li><Link href="/signup" className="text-zinc-400 transition-colors hover:text-white">Sign up</Link></li>
              <li><a href="#faq" className="text-zinc-400 transition-colors hover:text-white">FAQ</a></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Legal & Security</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li><Link href="/privacy" className="text-zinc-400 transition-colors hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/terms" className="text-zinc-400 transition-colors hover:text-white">Terms of Service</Link></li>
              <li><a href="#security" className="text-zinc-400 transition-colors hover:text-white">AES-256 Architecture</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/[0.06]">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-center text-xs text-zinc-600 sm:flex-row sm:px-5 sm:text-left">
            <p>© {new Date().getFullYear()} LinkForge · Open source (MIT) · Built for Creators</p>
            <p>One link. Every platform. Zero lock-in.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
