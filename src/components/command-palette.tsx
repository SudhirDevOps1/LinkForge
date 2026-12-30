"use client";

// =============================================================================
// ⌘ CommandPalette — quick navigation + actions for the dashboard (⌘K / Ctrl+K)
// Keyboard-first: type to filter, ↑/↓ to move, ↵ to run, Esc to close.
// =============================================================================
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Blocks,
  BookOpen,
  Copy,
  CornerDownLeft,
  ExternalLink,
  Files,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Mail,
  Palette,
  PanelLeft,
  Search,
  Settings,
  ShoppingBag,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import {
  DASHBOARD_PAGES,
  filterCommandItems,
  isCommandPaletteShortcut,
  type CommandSearchItem,
} from "@/lib/command-menu";
import { resolveShareUrl } from "@/lib/share";

type ActionId = "copy-public-link" | "open-public-page" | "toggle-sidebar" | "sign-out";

interface PaletteItem extends CommandSearchItem {
  icon: ComponentType<{ className?: string }>;
  href?: string;
  action?: ActionId;
}

const PAGE_ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/dashboard/links": ListOrdered,
  "/dashboard/blog": BookOpen,
  "/dashboard/store": ShoppingBag,
  "/dashboard/media": Files,
  "/dashboard/appearance": Palette,
  "/dashboard/analytics": BarChart3,
  "/dashboard/subscribers": Mail,
  "/dashboard/integrations": Blocks,
  "/dashboard/settings": Settings,
};

async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

export function CommandPalette({
  open,
  onOpenChange,
  slug,
  onToggleSidebar,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string | null;
  onToggleSidebar: () => void;
  onSignOut: () => void | Promise<void>;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const navItems = useMemo<PaletteItem[]>(
    () =>
      DASHBOARD_PAGES.map((page) => ({
        id: `nav-${page.href}`,
        label: page.label,
        hint: page.href,
        keywords: page.keywords,
        group: "Pages",
        icon: PAGE_ICONS[page.href] ?? LayoutDashboard,
        href: page.href,
      })),
    [],
  );

  const actionItems = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: "action-toggle-sidebar",
        label: "Toggle sidebar",
        hint: "Collapse or expand navigation",
        keywords: ["sidebar", "collapse", "expand", "panel", "layout"],
        group: "Actions",
        icon: PanelLeft,
        action: "toggle-sidebar",
      },
      {
        id: "action-sign-out",
        label: "Sign out",
        hint: "End your dashboard session",
        keywords: ["logout", "log out", "exit", "account"],
        group: "Actions",
        icon: LogOut,
        action: "sign-out",
      },
    ];

    if (slug) {
      actions.unshift(
        {
          id: "action-copy-public-link",
          label: "Copy public page link",
          hint: `/${slug}`,
          keywords: ["copy", "share", "url", "profile", "bio"],
          group: "Actions",
          icon: Copy,
          action: "copy-public-link",
        },
        {
          id: "action-open-public-page",
          label: "Open public page",
          hint: `/${slug}`,
          keywords: ["open", "view", "live", "profile", "preview"],
          group: "Actions",
          icon: ExternalLink,
          action: "open-public-page",
        },
      );
    }

    return actions;
  }, [slug]);

  const allItems = useMemo(() => [...navItems, ...actionItems], [navItems, actionItems]);
  const results = useMemo(() => filterCommandItems(allItems, query), [allItems, query]);
  const activeIndex = results.length === 0 ? -1 : Math.min(active, results.length - 1);

  // Global ⌘K / Ctrl+K shortcut (works from anywhere in the dashboard).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!isCommandPaletteShortcut(event)) return;
      event.preventDefault();
      onOpenChange(!open);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  // On open: reset, lock scroll, focus input, close on Escape.
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onOpenChange]);

  // Keep the active option visible in the scrollable list.
  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const id = `command-option-${results[activeIndex]?.id ?? ""}`;
    document.getElementById(id)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open, results]);

  async function execute(item: PaletteItem) {
    onOpenChange(false);

    if (item.href) {
      router.push(item.href);
      return;
    }

    switch (item.action) {
      case "copy-public-link": {
        if (!slug) return;
        const target = resolveShareUrl(`/${slug}`, window.location.origin);
        if (!target) {
          toast.error("Public page URL is not available right now");
          return;
        }
        await copyText(target);
        toast.success("Public page link copied!");
        return;
      }
      case "open-public-page": {
        if (!slug) return;
        const target = resolveShareUrl(`/${slug}`, window.location.origin);
        if (target) window.open(target, "_blank", "noopener,noreferrer");
        return;
      }
      case "toggle-sidebar":
        onToggleSidebar();
        return;
      case "sign-out":
        await onSignOut();
        return;
    }
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length > 0) setActive((activeIndex + 1) % results.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) setActive((activeIndex - 1 + results.length) % results.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const item = results[activeIndex];
      if (item) void execute(item);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh] sm:pt-[16vh]"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Close command menu"
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command menu"
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-ink-900 shadow-[0_30px_90px_rgba(0,0,0,0.65)]"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-autocomplete="list"
            aria-activedescendant={
              activeIndex >= 0 && results[activeIndex]
                ? `command-option-${results[activeIndex].id}`
                : undefined
            }
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder="Search pages or run an action…"
            aria-label="Search dashboard pages and actions"
            autoComplete="off"
            spellCheck={false}
            className="h-14 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-500"
          />
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close command menu"
            className="rounded-lg p-1.5 text-zinc-500 transition-colors hover:bg-white/10 hover:text-white focus-ring"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          ref={listRef}
          id="command-results"
          role="listbox"
          aria-label="Command results"
          className="max-h-[min(420px,55vh)] overflow-y-auto p-2"
        >
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-zinc-300">No results for “{query}”</p>
              <p className="mt-1 text-xs text-zinc-500">
                Try “links”, “analytics”, “theme”, or “copy”.
              </p>
            </div>
          ) : (
            results.map((item, index) => {
              const isActive = index === activeIndex;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`command-option-${item.id}`}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseMove={() => setActive(index)}
                  onClick={() => void execute(item)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                    isActive ? "bg-violet-500/20 text-white" : "text-zinc-300 hover:bg-white/5",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border",
                      isActive
                        ? "border-violet-400/40 bg-violet-500/20 text-violet-200"
                        : "border-white/10 bg-white/5 text-zinc-400",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{item.label}</span>
                    {item.hint ? (
                      <span className="block truncate text-xs text-zinc-500">{item.hint}</span>
                    ) : null}
                  </span>
                  <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 bg-white/[0.02] px-4 py-2.5 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-5 items-center rounded border border-white/10 bg-white/5 px-1.5 font-sans text-[10px] text-zinc-300">
              <ArrowUp className="h-3 w-3" />
            </kbd>
            <kbd className="inline-flex h-5 items-center rounded border border-white/10 bg-white/5 px-1.5 font-sans text-[10px] text-zinc-300">
              <ArrowDown className="h-3 w-3" />
            </kbd>
            navigate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-5 items-center rounded border border-white/10 bg-white/5 px-1.5 font-sans text-[10px] text-zinc-300">
              <CornerDownLeft className="h-3 w-3" />
            </kbd>
            select
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="inline-flex h-5 items-center rounded border border-white/10 bg-white/5 px-1.5 font-sans text-[10px] text-zinc-300">
              esc
            </kbd>
            close
          </span>
          <span className="ml-auto hidden sm:inline">⌘K / Ctrl+K to toggle</span>
        </div>
      </div>
    </div>
  );
}
