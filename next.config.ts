import type { NextConfig } from "next";

// =============================================================================
// ⚙️ next.config — Multi-platform compatible (Vercel / Cloudflare / Netlify /
// Railway / Render / Docker). Helmet-style security headers har route par.
// =============================================================================

// Dev needs 'unsafe-eval' for Turbopack HMR; production swaps it for
// 'wasm-unsafe-eval' only (DuckDB/WebAssembly) — no arbitrary eval in prod.
const isDev = process.env.NODE_ENV !== "production";
const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  ...(isDev ? ["'unsafe-eval'"] : ["'wasm-unsafe-eval'"]),
  "https://challenges.cloudflare.com",
  "https://cdn.jsdelivr.net",
].join(" ");

const cspHeader = `
  default-src 'self';
  script-src ${scriptSrc};
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  img-src 'self' blob: data: https:;
  font-src 'self' https://fonts.gstatic.com data:;
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-src 'self' https://calendly.com https://cal.com https://www.youtube.com https://open.spotify.com https://challenges.cloudflare.com https:;
  frame-ancestors 'self';
  worker-src 'self' blob:;
  connect-src 'self' https: wss:;
`.replace(/\s{2,}/g, " ").trim();

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspHeader },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Vercel apni file-tracing khud karta hai (standalone + Turbopack par uska
  // onBuildComplete `next-server.js.nft.json` dhoondhta reh jata hai) — isliye
  // Vercel builds par standalone OFF. Dockerfile `.next/standalone` copy karta
  // hai — self-hosting (Docker/Railway/Render) ke liye standalone ON rehta hai.
  ...(process.env.VERCEL ? {} : { output: "standalone" as const }),
  // pg-cloudflare workerd shims (dist/esm) ko standalone trace me force karo —
  // warna opennext esbuild pass fail hota hai ("Could not resolve pg-cloudflare",
  // upstream opennextjs-cloudflare#1214). Local/Docker par koi effect nahi.
  outputFileTracingIncludes: {
    "**/*": ["./node_modules/pg-cloudflare/dist/**/*", "./node_modules/pg-cloudflare/esm/**/*"],
  },
  outputFileTracingExcludes: {
    "**/*": [
      "./uploads/**/*",
      "./node_modules/@swc/core-linux-x64-gnu/**/*",
      "./node_modules/@swc/core-linux-x64-musl/**/*",
      "./node_modules/@esbuild/**/*",
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "@dnd-kit/core", "@dnd-kit/sortable", "drizzle-orm"],
  },
  // Avatars/logos kisi bhi HTTPS host se aa sakte hain (B2, R2, Supabase, ...)
  images: {
    remotePatterns: [{ protocol: "https", hostname: "**" }],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [];
  },
};


export default nextConfig;
