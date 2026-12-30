"use client";

// =============================================================================
// 📱 QRCodeButton — profile page QR code with PNG download + accessible dialog
// =============================================================================
import { Download, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Button, Dialog } from "@/components/ui";
import { resolveShareUrl, safeFileStem } from "@/lib/share";

interface QRCodeButtonProps {
  url: string;
  displayName: string;
}

export function QRCodeButton({ url, displayName }: QRCodeButtonProps) {
  const [open, setOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = resolveShareUrl(
    url,
    typeof window !== "undefined" ? window.location.origin : "",
  );

  useEffect(() => {
    if (!open || !canvasRef.current || !target) return;
    QRCode.toCanvas(canvasRef.current, target, {
      width: 280,
      margin: 2,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    }).catch(() => {});
  }, [open, target]);

  function downloadQR() {
    if (!canvasRef.current) return;
    const link = document.createElement("a");
    link.download = `${safeFileStem(displayName, "linkforge")}-qr.png`;
    link.href = canvasRef.current.toDataURL("image/png");
    link.click();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Download QR Code"
        aria-label={`Show QR code for ${displayName}`}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-zinc-300 transition-colors hover:bg-white/5 hover:text-white focus-ring"
      >
        <QrCode className="h-4 w-4" />
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} title="QR Code">
        <div className="space-y-3">
          <div className="flex justify-center rounded-2xl bg-white p-4">
            <canvas ref={canvasRef} aria-label={`QR code for ${displayName}`} />
          </div>
          <p className="truncate text-center text-xs text-zinc-500">{target || url}</p>
          <Button
            type="button"
            onClick={downloadQR}
            disabled={!target}
            className="w-full"
            variant="secondary"
          >
            <Download className="mr-2 h-4 w-4" />
            Download PNG
          </Button>
        </div>
      </Dialog>
    </>
  );
}
