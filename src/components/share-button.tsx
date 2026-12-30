"use client";

// =============================================================================
// 📤 ShareButton — native share + copy link + customizable QR studio
// Web Share API (mobile) → clipboard fallback (desktop) + QR dialog with
// color presets and SVG/PNG downloads.
// =============================================================================
import { Check, Copy, Download, QrCode, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { QRCodeSVG } from "qrcode.react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { resolveShareUrl, safeFileStem } from "@/lib/share";
import { Dialog, cn } from "./ui";

const QR_PRESETS = [
  { name: "Classic", fg: "#000000", bg: "#ffffff" },
  { name: "Violet", fg: "#6d28d9", bg: "#ffffff" },
  { name: "Emerald", fg: "#047857", bg: "#ffffff" },
  { name: "Midnight", fg: "#ffffff", bg: "#09090b" },
  { name: "Rose", fg: "#be123c", bg: "#fff1f2" },
] as const;

export function ShareButton({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [fgColor, setFgColor] = useState("#000000");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [downloading, setDownloading] = useState<"png" | null>(null);
  const qrRef = useRef<HTMLDivElement>(null);

  const shareTarget = resolveShareUrl(
    url,
    typeof window !== "undefined" ? window.location.origin : "",
  );

  async function copy() {
    if (!shareTarget) {
      toast.error("Link is not available to copy");
      return;
    }
    try {
      await navigator.clipboard.writeText(shareTarget);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = shareTarget;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    toast.success("Link copied!");
    setTimeout(() => setCopied(false), 2000);
  }

  async function share() {
    if (!shareTarget) {
      toast.error("Link is not available to share");
      return;
    }
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title, url: shareTarget });
        return;
      } catch (err) {
        if ((err as DOMException | undefined)?.name === "AbortError") return;
        /* other errors → fall back to copy */
      }
    }
    await copy();
  }

  function downloadSvg() {
    const svg = qrRef.current?.querySelector("svg");
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: "image/svg+xml;charset=utf-8",
    });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `${safeFileStem(title, "linkforge")}-qr.svg`;
    a.click();
    URL.revokeObjectURL(href);
    toast.success("QR SVG downloaded");
  }

  async function downloadPng() {
    if (!shareTarget) return;
    setDownloading("png");
    try {
      const dataUrl = await QRCode.toDataURL(shareTarget, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: fgColor, light: bgColor },
      });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `${safeFileStem(title, "linkforge")}-qr.png`;
      a.click();
      toast.success("QR PNG downloaded");
    } catch {
      toast.error("Could not generate QR PNG");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <>
      <div className="mt-8 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={share}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-medium transition-colors hover:bg-white/5 focus-ring"
        >
          <Share2 className="h-4 w-4" /> Share
        </button>
        <button
          type="button"
          onClick={copy}
          className={cn(
            "inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors focus-ring",
            copied ? "border-emerald-400/40 text-emerald-300" : "border-white/15 hover:bg-white/5",
          )}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied!" : "Copy link"}
        </button>
        <button
          type="button"
          onClick={() => setQrOpen(true)}
          aria-label="Show QR code"
          title="Show QR code"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 transition-colors hover:bg-white/5 focus-ring"
        >
          <QrCode className="h-4 w-4" />
        </button>
      </div>

      <Dialog open={qrOpen} onClose={() => setQrOpen(false)} title="Share QR code">
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-zinc-400">
            Scan to open {title}. Pick a color preset or customize colors, then download as SVG or
            high-resolution PNG.
          </p>

          <div
            ref={qrRef}
            className="flex justify-center rounded-2xl border border-white/10 p-5"
            style={{ background: bgColor }}
          >
            <QRCodeSVG
              value={shareTarget || "https://linkforge.app"}
              size={220}
              level="M"
              marginSize={2}
              fgColor={fgColor}
              bgColor={bgColor}
              title={`QR code for ${title}`}
            />
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Color preset
            </p>
            <div className="flex flex-wrap gap-2">
              {QR_PRESETS.map((preset) => {
                const selected =
                  preset.fg.toLowerCase() === fgColor.toLowerCase() &&
                  preset.bg.toLowerCase() === bgColor.toLowerCase();
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setFgColor(preset.fg);
                      setBgColor(preset.bg);
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors focus-ring",
                      selected
                        ? "border-violet-400/60 bg-violet-500/20 text-violet-100"
                        : "border-white/10 bg-white/[0.03] text-zinc-300 hover:bg-white/10",
                    )}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-white/25"
                      style={{
                        background: `linear-gradient(135deg, ${preset.fg} 50%, ${preset.bg} 50%)`,
                      }}
                      aria-hidden
                    />
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300">
              Foreground
              <input
                type="color"
                value={fgColor}
                onChange={(event) => setFgColor(event.target.value)}
                aria-label="QR foreground color"
                className="h-8 w-10 cursor-pointer rounded-lg border border-white/15 bg-transparent p-0.5"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-zinc-300">
              Background
              <input
                type="color"
                value={bgColor}
                onChange={(event) => setBgColor(event.target.value)}
                aria-label="QR background color"
                className="h-8 w-10 cursor-pointer rounded-lg border border-white/15 bg-transparent p-0.5"
              />
            </label>
          </div>

          <p className="break-all rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-center text-xs text-zinc-500">
            {shareTarget}
          </p>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={downloadSvg}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 px-3.5 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/5 focus-ring"
            >
              <Download className="h-4 w-4" /> SVG
            </button>
            <button
              type="button"
              onClick={() => void downloadPng()}
              disabled={downloading === "png"}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-violet-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-violet-400 focus-ring disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading === "png" ? "Generating…" : "Download PNG"}
            </button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
