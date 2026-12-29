"use client";

// =============================================================================
// 💥 Global error boundary — root layout crash hone par bhi recovery UI
// (Is file me apna <html>/<body> chahiye hota hai — Next.js requirement)
// =============================================================================
import { Home, RefreshCw } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#050508", color: "#f4f4f8", fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}>
        <div
          style={{
            position: "relative",
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            textAlign: "center",
            overflow: "hidden",
            background:
              "radial-gradient(ellipse 60% 45% at 50% 0%, rgba(139,92,246,0.28), transparent 70%), #050508",
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              marginBottom: 28,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "-0.02em",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 36,
                height: 36,
                borderRadius: 11,
                background: "linear-gradient(135deg, #8b5cf6, #e879f9)",
                color: "#fff",
                fontSize: 15,
                fontWeight: 700,
              }}
            >
              LF
            </span>
            LinkForge
          </div>

          <div
            style={{
              width: "100%",
              maxWidth: 440,
              padding: "36px 28px",
              borderRadius: 24,
              border: "1px solid rgba(255,255,255,0.09)",
              background: "rgba(255,255,255,0.035)",
              boxShadow: "0 30px 70px -36px rgba(0,0,0,0.9)",
            }}
          >
            <h1 style={{ fontSize: 24, margin: "0 0 8px", fontWeight: 700 }}>Something went wrong</h1>
            <p style={{ color: "#a1a1aa", fontSize: 14, lineHeight: 1.6, maxWidth: 340, margin: "0 auto" }}>
              An unexpected error occurred. Please refresh the page or try again in a few moments — your data is safe.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, marginTop: 26 }}>
              <button
                type="button"
                onClick={() => reset()}
                style={{
                  height: 42,
                  padding: "0 20px",
                  borderRadius: 12,
                  border: "1px solid rgba(196,181,253,0.45)",
                  background: "linear-gradient(135deg, #8b5cf6, #d946ef)",
                  color: "#fff",
                  fontWeight: 600,
                  fontSize: 14,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <RefreshCw size={16} /> Try again
              </button>
              <a
                href="/"
                style={{
                  height: 42,
                  padding: "0 20px",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.15)",
                  background: "rgba(255,255,255,0.04)",
                  color: "#e4e4e7",
                  fontSize: 14,
                  fontWeight: 600,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Home size={16} /> Back home
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
