// =============================================================================
// LinkForge Brand Mark & Logo Lockup
// Single source of truth for the brand identity across landing, auth,
// dashboard, docs, legal pages and error states.
// =============================================================================
import Link from "next/link";
import { cn } from "@/lib/cn";

const SIZES = {
  xs: { mark: 28, text: "text-sm", gap: "gap-2" },
  sm: { mark: 32, text: "text-base", gap: "gap-2" },
  md: { mark: 36, text: "text-lg", gap: "gap-2.5" },
  lg: { mark: 44, text: "text-2xl", gap: "gap-3" },
  xl: { mark: 56, text: "text-3xl", gap: "gap-3.5" },
} as const;

export type LogoSize = keyof typeof SIZES;

/**
 * The LinkForge emblem: an interlocking chain-link forged inside a
 * luminous violet → fuchsia squircle, finished with a four-point spark.
 */
export function LogoMark({
  size = 36,
  className,
  glow = false,
  title = "LinkForge",
}: {
  size?: number;
  className?: string;
  glow?: boolean;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={cn(
        "shrink-0 select-none",
        glow && "drop-shadow-[0_0_18px_rgba(139,92,246,0.55)]",
        className,
      )}
    >
      <defs>
        <linearGradient id="lf-logo-surface" x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="0.55" stopColor="#a855f7" />
          <stop offset="1" stopColor="#e879f9" />
        </linearGradient>
        <linearGradient id="lf-logo-edge" x1="8" y1="4" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.0" />
        </linearGradient>
        <radialGradient id="lf-logo-sheen" cx="0.25" cy="0.15" r="0.75">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.42" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Squircle tile */}
      <rect x="2" y="2" width="44" height="44" rx="13.5" fill="url(#lf-logo-surface)" />
      <rect x="2" y="2" width="44" height="44" rx="13.5" fill="url(#lf-logo-sheen)" />
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="12.75"
        stroke="url(#lf-logo-edge)"
        strokeWidth="1.5"
      />

      {/* Interlocking link glyph */}
      <g
        stroke="#ffffff"
        strokeWidth="3.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        transform="rotate(-45 23 25)"
      >
        <rect x="8.5" y="19.5" width="15.5" height="11" rx="5.5" />
        <rect x="24" y="19.5" width="15.5" height="11" rx="5.5" />
      </g>

      {/* Forge spark */}
      <path
        d="M35.6 8.2l1.35 3.35 3.35 1.35-3.35 1.35-1.35 3.35-1.35-3.35-3.35-1.35 3.35-1.35z"
        fill="#ffffff"
        fillOpacity="0.95"
      />
    </svg>
  );
}

/**
 * Full logo lockup — emblem + wordmark.
 * Renders a link when `href` is provided, otherwise a plain span group.
 */
export function Logo({
  size = "md",
  href,
  className,
  glow = false,
  showWordmark = true,
  subtitle,
}: {
  size?: LogoSize;
  href?: string;
  className?: string;
  glow?: boolean;
  showWordmark?: boolean;
  subtitle?: string;
}) {
  const s = SIZES[size];
  const content = (
    <>
      <LogoMark size={s.mark} glow={glow} className="transition-transform duration-300 group-hover:scale-[1.04]" />
      {showWordmark ? (
        <span className={cn("flex flex-col leading-none", subtitle && "gap-1")}>
          <span className={cn("font-display font-bold tracking-tight text-white", s.text)}>
            Link<span className="text-gradient">Forge</span>
          </span>
          {subtitle ? (
            <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  );

  const classes = cn("group inline-flex items-center", s.gap, className);

  if (href) {
    return (
      <Link href={href} className={classes} aria-label="LinkForge home">
        {content}
      </Link>
    );
  }
  return <span className={classes}>{content}</span>;
}
