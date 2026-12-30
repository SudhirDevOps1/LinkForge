"use client";

// =============================================================================
// 🔗 CopyLinkButton — one-tap public URL copy with clipboard fallback + toast
// =============================================================================
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { resolveShareUrl } from "@/lib/share";

export function CopyLinkButton({
  url,
  label = "Copy link",
  className,
}: {
  url: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const target = resolveShareUrl(
      url,
      typeof window !== "undefined" ? window.location.origin : "",
    );
    if (!target) {
      toast.error("Public page URL is not available right now");
      return;
    }
    try {
      await navigator.clipboard.writeText(target);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = target;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    toast.success("Public page link copied!");
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? "Public page link copied" : label}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors focus-ring",
        copied
          ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
          : "border-white/15 text-zinc-200 hover:bg-white/5",
        className,
      )}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      <span className="hidden sm:inline">{copied ? "Copied!" : label}</span>
    </button>
  );
}
