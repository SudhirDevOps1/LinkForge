"use client";

import { Check, Download, Globe, Layers, Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Input, Textarea } from "./ui";

interface PreviewLink {
  url: string;
  title: string;
  description?: string;
  thumbnailUrl?: string | null;
  price?: string | null;
  currency?: string | null;
  cached?: boolean;
}

export function BioBulkImporter() {
  // 1-Click Public Bio Importer
  const [bioUrl, setBioUrl] = useState("");
  const [bioLoading, setBioLoading] = useState(false);
  const [bioSource, setBioSource] = useState<string | null>(null);
  const [bioLinks, setBioLinks] = useState<PreviewLink[]>([]);
  const [selectedBio, setSelectedBio] = useState<Set<string>>(new Set());

  // Bulk URL Paste
  const [bulkText, setBulkText] = useState("");
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkLinks, setBulkLinks] = useState<PreviewLink[]>([]);
  const [selectedBulk, setSelectedBulk] = useState<Set<string>>(new Set());

  const [importing, setImporting] = useState(false);

  async function fetchBioPage() {
    if (!bioUrl.trim()) return;
    setBioLoading(true);
    try {
      const res = await fetch("/api/links/bio-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: bioUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch bio page");
      const found = (data.links ?? []) as PreviewLink[];
      setBioSource(`${data.source}${data.cached ? " (cached 24h)" : ""}`);
      setBioLinks(found);
      setSelectedBio(new Set(found.map((l) => l.url)));
      toast.success(`Found ${found.length} links${data.cached ? " (cached)" : ""}`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBioLoading(false);
    }
  }

  async function fetchBulkUrls() {
    const urls = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /^https?:\/\//i.test(line))
      .slice(0, 20);
    if (urls.length === 0) {
      toast.error("Paste at least one valid http(s) URL");
      return;
    }
    setBulkLoading(true);
    try {
      const res = await fetch("/api/links/bulk-scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urls }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Bulk scrape failed");
      const rows = (data.results ?? [])
        .filter((r: { ok: boolean; data?: PreviewLink }) => r.ok && r.data)
        .map((r: { url: string; data: PreviewLink }) => ({
          url: r.url,
          title: r.data.title,
          description: r.data.description,
          thumbnailUrl: r.data.thumbnailUrl,
          price: r.data.price,
          currency: r.data.currency,
          cached: r.data.cached,
        }));
      setBulkLinks(rows);
      setSelectedBulk(new Set(rows.map((l: PreviewLink) => l.url)));
      toast.success(`Fetched ${rows.length} previews`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBulkLoading(false);
    }
  }

  async function importSelected(items: PreviewLink[], selected: Set<string>, onClear: () => void) {
    const chosen = items.filter((i) => selected.has(i.url));
    if (chosen.length === 0) {
      toast.error("Select at least one link to import");
      return;
    }
    setImporting(true);
    try {
      const res = await fetch("/api/integrations/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          links: chosen.map((c) => ({
            title: c.title,
            url: c.url,
            description: c.price
              ? `${c.currency ? `${c.currency} ` : ""}${c.price}${c.description ? ` · ${c.description}` : ""}`.slice(0, 200)
              : (c.description ?? "").slice(0, 200),
            icon: c.price ? "product" : "link",
            type: c.price ? "product" : "link",
            thumbnailUrl: c.thumbnailUrl ?? null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");
      toast.success(`Imported ${data.importedCount} link(s) (${data.skippedCount} skipped as duplicates)`);
      onClear();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setImporting(false);
    }
  }

  function toggle(set: Set<string>, url: string, setter: (next: Set<string>) => void) {
    const next = new Set(set);
    if (next.has(url)) next.delete(url);
    else next.add(url);
    setter(next);
  }

  return (
    <div className="space-y-6">
      {/* 1-Click Public Bio Importer */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/20 text-violet-300">
            <Globe className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-white">1-Click Public Bio Importer</h3>
            <p className="text-xs text-zinc-400">
              Import public links from Linktree, Bento, Beacons, or Carrd (24h cached · 0 B2 storage used).
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="https://linktr.ee/yourname"
            value={bioUrl}
            onChange={(e) => setBioUrl(e.target.value)}
          />
          <Button onClick={fetchBioPage} loading={bioLoading} className="shrink-0">
            {bioLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Preview Links
          </Button>
        </div>

        {bioLinks.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Source: {bioSource} · {selectedBio.size}/{bioLinks.length} selected</span>
              <Button
                size="sm"
                loading={importing}
                onClick={() => importSelected(bioLinks, selectedBio, () => { setBioLinks([]); setSelectedBio(new Set()); })}
              >
                <Download className="h-3.5 w-3.5" /> Import Selected
              </Button>
            </div>
            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {bioLinks.map((item) => {
                const checked = selectedBio.has(item.url);
                return (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => toggle(selectedBio, item.url, setSelectedBio)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                      checked ? "border-violet-500/50 bg-violet-500/10" : "border-white/10 bg-white/[0.02]"
                    }`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                      checked ? "border-violet-400 bg-violet-500 text-white" : "border-white/20"
                    }`}>
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{item.title}</p>
                      <p className="truncate text-[11px] text-zinc-500">{item.url}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bulk URL Paste */}
      <div className="rounded-3xl border border-white/10 bg-zinc-900/50 p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-fuchsia-500/20 text-fuchsia-300">
            <Layers className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-white">Bulk URL Paste (Max 20)</h3>
            <p className="text-xs text-zinc-400">
              Paste one URL per line — extracts OG title, remote thumbnail, and product price automatically.
            </p>
          </div>
        </div>
        <Textarea
          rows={4}
          placeholder={"https://github.com/SudhirDevOps1/LinkForge\nhttps://gumroad.com/l/example-product"}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
        />
        <div className="flex justify-end">
          <Button onClick={fetchBulkUrls} loading={bulkLoading}>
            <Sparkles className="h-4 w-4" /> Fetch Previews
          </Button>
        </div>

        {bulkLinks.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>{selectedBulk.size}/{bulkLinks.length} selected</span>
              <Button
                size="sm"
                loading={importing}
                onClick={() => importSelected(bulkLinks, selectedBulk, () => { setBulkLinks([]); setSelectedBulk(new Set()); })}
              >
                <Download className="h-3.5 w-3.5" /> Import Selected
              </Button>
            </div>
            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {bulkLinks.map((item) => {
                const checked = selectedBulk.has(item.url);
                return (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => toggle(selectedBulk, item.url, setSelectedBulk)}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                      checked ? "border-fuchsia-500/50 bg-fuchsia-500/10" : "border-white/10 bg-white/[0.02]"
                    }`}
                  >
                    {item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/5 text-zinc-500">
                        <Globe className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-white">{item.title}</p>
                      <div className="flex items-center gap-2">
                        {item.price && (
                          <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            {item.currency ? `${item.currency} ` : ""}{item.price}
                          </span>
                        )}
                        <span className="truncate text-[11px] text-zinc-500">{item.url}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
