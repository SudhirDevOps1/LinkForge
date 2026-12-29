import { ImageResponse } from "next/og";

export const alt = "LinkForge — One link. Every platform. Zero lock-in.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "68px 76px",
          background:
            "radial-gradient(circle at 18% 8%, rgba(139,92,246,0.42), transparent 44%), radial-gradient(circle at 86% 88%, rgba(232,121,249,0.28), transparent 46%), radial-gradient(circle at 55% 48%, rgba(56,189,248,0.10), transparent 45%), #050509",
          color: "#f4f4f8",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
          position: "relative",
        }}
      >
        {/* Top bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: 20,
                background: "linear-gradient(135deg, #8b5cf6 0%, #a855f7 55%, #e879f9 100%)",
                border: "1px solid rgba(255,255,255,0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 12px 36px rgba(139,92,246,0.45)",
              }}
            >
              <svg width="38" height="38" viewBox="0 0 48 48" fill="none">
                <g stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" transform="rotate(-45 23 25)">
                  <rect x="8.5" y="19.5" width="15.5" height="11" rx="5.5" />
                  <rect x="24" y="19.5" width="15.5" height="11" rx="5.5" />
                </g>
                <path d="M35.6 8.2l1.35 3.35 3.35 1.35-3.35 1.35-1.35 3.35-1.35-3.35-3.35-1.35 3.35-1.35z" fill="#ffffff" />
              </svg>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: "-0.025em" }}>LinkForge</div>
              <div style={{ fontSize: 16, color: "#a78bfa", fontWeight: 600, letterSpacing: "0.06em" }}>
                OPEN-SOURCE CREATOR OS
              </div>
            </div>
          </div>

          <div
            style={{
              padding: "10px 20px",
              borderRadius: 999,
              border: "1px solid rgba(52,211,153,0.4)",
              background: "rgba(16,185,129,0.12)",
              fontSize: 18,
              fontWeight: 600,
              color: "#6ee7b7",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            MIT · Self-Host Anywhere
          </div>
        </div>

        {/* Hero Copy */}
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontSize: 78,
              fontWeight: 900,
              lineHeight: 1.04,
              letterSpacing: "-0.04em",
            }}
          >
            One link.&nbsp;
            <span style={{ color: "#c084fc" }}>Every platform.</span>
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, color: "#a1a1aa", letterSpacing: "-0.02em" }}>
            Smart routing · Storefront · Blog · Analytics
          </div>
          <div style={{ fontSize: 24, color: "#71717a", maxWidth: 920 }}>
            Link-in-bio builder with device/geo/A-B short links, Razorpay &amp; Stripe fulfillment, newsletters, and DuckDB analytics.
          </div>
        </div>

        {/* Feature pills */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {[
            "Smart /s/ Links",
            "0% Fee Storefront",
            "Passkeys & 2FA",
            "UTM + Bot Filter",
            "Newsletter Broadcasts",
          ].map((label) => (
            <div
              key={label}
              style={{
                padding: "10px 20px",
                borderRadius: 999,
                border: "1px solid rgba(167,139,250,0.35)",
                background: "rgba(139,92,246,0.14)",
                fontSize: 19,
                fontWeight: 600,
                color: "#e9d5ff",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
