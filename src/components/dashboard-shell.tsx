"use client";

// =============================================================================
// 🧭 Dashboard Shell — sidebar + topbar + responsive mobile nav & drawer
// Features:
// - Collapsible desktop sidebar (compact icon-only vs full expanded)
// - Auto-collapse on medium screens to give maximum room to editors
// - Persistent collapsed state via localStorage
// - No overflow-x clipping on wrapper to keep phone preview 100% sticky
// =============================================================================
import {
  BarChart3,
  Blocks,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Files,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  Palette,
  Search,
  Settings,
  ShoppingBag,
  Mail,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CommandPalette } from "@/components/command-palette";
import { Logo, LogoMark } from "@/components/logo";
import { cn } from "@/components/ui";
import { DASHBOARD_PAGES } from "@/lib/command-menu";

const NAV_ICONS = {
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
} as const;

const NAV = DASHBOARD_PAGES.map((page) => ({
  href: page.href,
  label: page.label,
  icon: NAV_ICONS[page.href],
}));

export function DashboardShell({
  slug,
  children,
}: {
  slug: string | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("linkforge_sidebar_collapsed");
      if (saved !== null) {
        setCollapsed(saved === "true");
      } else if (typeof window !== "undefined" && window.innerWidth < 1280) {
        setCollapsed(true);
      }
    } catch {}
  }, []);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("linkforge_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  }

  // Mobile drawer: lock background scroll + close on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileMenuOpen]);

  // Close the drawer automatically after route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  const isActive = (href: string) =>
    href === "/dashboard" ? pathname === href : pathname.startsWith(href);

  // Primary mobile tabs
  const primaryMobileNav = [
    { href: "/dashboard/links", label: "Links", icon: ListOrdered },
    { href: "/dashboard/appearance", label: "Style", icon: Palette },
    { href: "/dashboard/analytics", label: "Stats", icon: BarChart3 },
    { href: "/dashboard/subscribers", label: "Audience", icon: Mail },
  ];

  return (
    <div className="flex min-h-screen bg-ink-950 text-white antialiased">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-xl focus:bg-violet-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Sidebar (desktop, collapsible) */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-white/5 bg-ink-900/80 p-3 backdrop-blur-xl md:flex transition-all duration-300 ease-in-out",
          collapsed ? "w-20 items-center" : "w-60",
        )}
      >
        {/* Header: Logo + Collapse/Expand Toggle */}
        <div
          className={cn(
            "mb-6 flex items-center pt-2",
            collapsed ? "flex-col gap-3 justify-center" : "justify-between px-2",
          )}
        >
          <Logo href="/" size="sm" showWordmark={!collapsed} className="min-w-0" />
          <button
            type="button"
            onClick={toggleCollapsed}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10 transition-all shrink-0"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Command palette trigger */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          title={collapsed ? "Search (⌘K)" : undefined}
          aria-label="Open command menu"
          className={cn(
            "mb-2 flex items-center rounded-xl border border-white/10 bg-white/[0.04] text-zinc-400 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white focus-ring",
            collapsed ? "mx-auto h-10 w-10 justify-center" : "w-full gap-2 px-3 py-2 text-xs",
          )}
        >
          <Search className="h-4 w-4 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 truncate text-left">Search…</span>
              <kbd className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-zinc-400">
                ⌘K
              </kbd>
            </>
          )}
        </button>

        {/* Navigation Items */}
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto [scrollbar-width:none] w-full">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed ? item.label : undefined}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={cn(
                "flex items-center rounded-xl py-2.5 text-sm font-medium transition-all group relative focus-ring",
                collapsed ? "justify-center px-0 w-11 h-11 mx-auto" : "gap-3 px-3.5",
                isActive(item.href)
                  ? "bg-violet-500/15 text-violet-100 shadow-[inset_0_0_0_1px_rgba(139,92,246,.25)]"
                  : "text-zinc-400 hover:bg-white/5 hover:text-white",
              )}
            >
              {isActive(item.href) && !collapsed ? (
                <span aria-hidden className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-violet-300 to-fuchsia-300" />
              ) : null}
              <item.icon className={cn("h-4.5 w-4.5 shrink-0", isActive(item.href) && "text-violet-300")} />
              {!collapsed && <span className="truncate">{item.label}</span>}
              {collapsed && (
                <span className="pointer-events-none absolute left-full ml-3 hidden rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-white shadow-xl border border-white/10 group-hover:block whitespace-nowrap z-50">
                  {item.label}
                </span>
              )}
            </Link>
          ))}
        </nav>

        {/* Footer actions */}
        <div className={cn("space-y-1 border-t border-white/5 pt-3 w-full", collapsed && "flex flex-col items-center")}>
          {slug ? (
            <a
              href={`/${slug}`}
              target="_blank"
              rel="noreferrer"
              title={collapsed ? `View live page (/${slug})` : undefined}
              className={cn(
                "flex items-center rounded-xl py-2.5 text-sm font-medium text-zinc-400 transition-all hover:bg-white/5 hover:text-white group relative",
                collapsed ? "justify-center w-11 h-11" : "gap-3 px-3.5",
              )}
            >
              <ExternalLink className="h-4.5 w-4.5 shrink-0" />
              {!collapsed && <span className="truncate">View live page</span>}
              {collapsed && (
                <span className="pointer-events-none absolute left-full ml-3 hidden rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-white shadow-xl border border-white/10 group-hover:block whitespace-nowrap z-50">
                  View live page
                </span>
              )}
            </a>
          ) : null}
          <button
            onClick={signOut}
            title={collapsed ? "Sign out" : undefined}
            className={cn(
              "flex items-center rounded-xl py-2.5 text-sm font-medium text-zinc-400 transition-all hover:bg-red-500/10 hover:text-red-300 group relative",
              collapsed ? "justify-center w-11 h-11" : "gap-3 px-3.5 w-full",
            )}
          >
            <LogOut className="h-4.5 w-4.5 shrink-0" />
            {!collapsed && <span className="truncate">Sign out</span>}
            {collapsed && (
              <span className="pointer-events-none absolute left-full ml-3 hidden rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-semibold text-red-300 shadow-xl border border-white/10 group-hover:block whitespace-nowrap z-50">
                Sign out
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="safe-top fixed inset-x-0 top-0 z-30 border-b border-white/[0.07] bg-ink-950/85 backdrop-blur-2xl md:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <Logo href="/" size="xs" />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-ring"
            >
              <Search className="h-4 w-4" />
            </button>
            {slug ? (
              <a
                href={`/${slug}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
                aria-label="View live page"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Live</span>
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="dashboard-mobile-drawer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white focus-ring"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Primary mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-ink-950/95 px-1.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_rgba(0,0,0,0.5)] backdrop-blur-2xl md:hidden"
      >
        {primaryMobileNav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive(item.href) ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors",
              isActive(item.href) ? "text-violet-200 font-semibold" : "text-zinc-500 hover:text-zinc-300",
            )}
          >
            <span
              className={cn(
                "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                isActive(item.href) ? "bg-violet-500/20" : "bg-transparent",
              )}
            >
              <item.icon className={cn("h-[18px] w-[18px]", isActive(item.href) ? "text-violet-300" : "text-zinc-500")} />
            </span>
            {item.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open all navigation"
          className={cn(
            "flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium text-zinc-500 transition-colors hover:text-zinc-300",
            mobileMenuOpen && "text-violet-300",
          )}
        >
          <span className="flex h-7 w-10 items-center justify-center rounded-full">
            <Menu className="h-[18px] w-[18px]" />
          </span>
          Menu
        </button>
      </nav>

      {/* Mobile Slide-Up Full Navigation Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end md:hidden animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-md"
          />
          <div
            id="dashboard-mobile-drawer"
            className="safe-bottom relative max-h-[88vh] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-ink-900 p-5 shadow-[0_-30px_80px_rgba(0,0,0,0.7)] animate-slide-up"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/[0.07] pb-3">
              <div className="flex items-center gap-2.5">
                <LogoMark size={28} />
                <span className="font-display font-bold">Navigation Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white focus-ring"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl border p-3 text-xs font-semibold transition-all focus-ring",
                    isActive(item.href)
                      ? "border-violet-500/40 bg-violet-500/15 text-violet-200"
                      : "border-white/[0.06] bg-white/[0.02] text-zinc-300 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4 text-violet-400" />
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="space-y-2 border-t border-white/[0.07] pt-3">
              {slug && (
                <a
                  href={`/${slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white/10"
                >
                  <ExternalLink className="h-4 w-4" />
                  View Live Public Page (/{slug})
                </a>
              )}
              <button
                type="button"
                onClick={signOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 py-2.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 focus-ring"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        slug={slug}
        onToggleSidebar={toggleCollapsed}
        onSignOut={signOut}
      />

      {/* Main content area */}
      <main
        id="main-content"
        className={cn(
          "relative min-w-0 flex-1 px-4 pt-[calc(4.5rem+env(safe-area-inset-top))] pb-[calc(6.75rem+env(safe-area-inset-bottom))] transition-all duration-300 ease-in-out sm:px-6 md:pb-12 md:pt-8 lg:px-8",
          collapsed ? "md:ml-20" : "md:ml-60",
        )}
      >
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-64 overflow-hidden">
          <div className="absolute -top-24 left-1/3 h-56 w-[480px] -translate-x-1/2 rounded-full bg-violet-600/10 blur-[110px]" />
        </div>
        <div className="relative z-[1] mx-auto max-w-7xl 2xl:max-w-[1540px]">
          {children}
        </div>
      </main>
    </div>
  );
}
