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
          padding: "72px 80px",
          background:
            "radial-gradient(circle at 20% 10%, rgba(139,92,246,0.35), transparent 45%), radial-gradient(circle at 85% 90%, rgba(217,70,239,0.25), transparent 45%), #050508",
          color: "#f4f4f8",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 22,
              background: "linear-gradient(135deg, #8b5cf6, #e879f9)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 36,
              fontWeight: 700,
              color: "#fff",
            }}
          >
            LF
          </div>
          <div style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-0.02em" }}>
            LinkForge
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontSize: 78,
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.035em",
            }}
          >
            One link.{" "}
            <span style={{ color: "#c084fc" }}>Every platform.</span>
          </div>
          <div style={{ fontSize: 46, fontWeight: 700, color: "#a1a1aa" }}>
            Zero lock-in. 100% open source.
          </div>
          <div style={{ fontSize: 28, color: "#71717a", maxWidth: 900 }}>
            Premium link-in-bio builder · Any database · Any cloud · Privacy-first analytics
          </div>
        </div>

        <div style={{ display: "flex", gap: 14 }}>
          {["MIT Licensed", "Self-host anywhere", "AES-256 encrypted", "$0 forever"].map(
            (label) => (
              <div
                key={label}
                style={{
                  padding: "10px 22px",
                  borderRadius: 999,
                  border: "1px solid rgba(167,139,250,0.35)",
                  background: "rgba(139,92,246,0.12)",
                  fontSize: 22,
                  color: "#d8b4fe",
                }}
              >
                {label}
              </div>
            ),
          )}
        </div>
      </div>
    ),
    { ...size },
  );
}
