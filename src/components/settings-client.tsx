"use client";

// =============================================================================
// ⚙️ SettingsClient — profile, avatar, data (export/import), webhooks, API keys
// =============================================================================
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Code,
  Copy,
  Database,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Plug,
  Shield,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
  UserRound,
  Webhook,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, Field, Input, Select, Switch, Tabs, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { PLATFORM_HOSTS, urlMatchesHost } from "@/lib/url";
import { PasskeySettings } from "@/components/dashboard/PasskeySettings";
import { TwoFactorSettings } from "@/components/dashboard/TwoFactorSettings";

interface WebhookRow {
  id: string;
  url: string;
  events: string[];
  isActive: boolean;
  secretPreview: string;
  createdAt: string;
}

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: string | null;
  revoked: boolean;
  createdAt: string;
}

interface AnnouncementShape {
  text: string;
  emoji?: string;
  url?: string;
  expiresAt?: string;
}

interface ProfileShape {
  slug: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  customDomain: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  ogImageUrl: string | null;
  analyticsEnabled: boolean;
  isPublished: boolean;
  // 🔒 Privacy
  hasPassword: boolean; // server sends true/false, never the hash
  noIndex: boolean;
  hidePublicStats: boolean;
  announcement: AnnouncementShape | null;
  metaPixelId: string | null;
  tiktokPixelId: string | null;
  googleAnalyticsId: string | null;
  mailchimpApiKey: string | null;
  upiId: string | null;
}

async function api<T = Record<string, unknown>>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...init });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Request failed");
  return data as T;
}

export function SettingsClient({
  profile,
  userEmail,
  twoFactorEnabled = false,
  webhooks: initialHooks,
  apiKeys: initialKeys,
}: {
  profile: ProfileShape;
  userEmail: string;
  twoFactorEnabled?: boolean;
  webhooks: WebhookRow[];
  apiKeys: ApiKeyRow[];
}) {
  const [tab, setTab] = useState("general");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">{userEmail}</p>
      </div>
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "general", label: "General", icon: <UserRound className="h-4 w-4" /> },
          { id: "security", label: "Security & 2FA", icon: <Lock className="h-4 w-4" /> },
          { id: "privacy", label: "Privacy", icon: <Shield className="h-4 w-4" /> },
          { id: "avatar", label: "Avatar", icon: <Camera className="h-4 w-4" /> },
          { id: "data", label: "Data", icon: <Database className="h-4 w-4" /> },
          { id: "monetization", label: "Monetization", icon: <KeyRound className="h-4 w-4" /> },
          { id: "pixels", label: "Pixels & CRM", icon: <Plug className="h-4 w-4" /> },
          { id: "webhooks", label: "Webhooks", icon: <Webhook className="h-4 w-4" /> },
          { id: "keys", label: "API Keys", icon: <KeyRound className="h-4 w-4" /> },
        ]}
      />
      {tab === "general" ? <GeneralTab profile={profile} /> : null}
      {tab === "security" ? (
        <div className="space-y-6">
          <PasskeySettings />
          <TwoFactorSettings initialEnabled={twoFactorEnabled} />
        </div>
      ) : null}
      {tab === "privacy" ? <PrivacyTab profile={profile} /> : null}
      {tab === "avatar" ? <AvatarTab profile={profile} /> : null}
      {tab === "data" ? <DataTab /> : null}
      {tab === "monetization" ? <MonetizationTab profile={profile} /> : null}
      {tab === "pixels" ? <PixelsTab profile={profile} /> : null}
      {tab === "webhooks" ? <WebhooksTab initialHooks={initialHooks} /> : null}
      {tab === "keys" ? <ApiKeysTab initialKeys={initialKeys} /> : null}
    </div>
  );
}

// ---- General ---------------------------------------------------------------------
function GeneralTab({ profile }: { profile: ProfileShape }) {
  const [form, setForm] = useState({
    slug: profile.slug,
    displayName: profile.displayName,
    bio: profile.bio,
    customDomain: profile.customDomain ?? "",
    seoTitle: profile.seoTitle ?? "",
    seoDescription: profile.seoDescription ?? "",
    analyticsEnabled: profile.analyticsEnabled,
    isPublished: profile.isPublished,
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api("/api/profile", { method: "PATCH", body: JSON.stringify(form) });
      toast.success("Profile saved successfully");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-5">
        <h2 className="font-display text-lg font-semibold">Profile</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Display name">
            <Input
              maxLength={80}
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </Field>
          <Field label="Slug" hint="Your public URL: /your-slug">
            <Input
              maxLength={39}
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
            />
          </Field>
        </div>
        <Field label="Bio" hint={`${form.bio.length}/300`}>
          <Textarea
            maxLength={300}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-3 text-sm text-zinc-300">
            <Switch
              checked={form.isPublished}
              onCheckedChange={(v) => setForm({ ...form, isPublished: v })}
              aria-label="published"
            />
            Page published
          </label>
          <label className="flex items-center gap-3 text-sm text-zinc-300">
            <Switch
              checked={form.analyticsEnabled}
              onCheckedChange={(v) => setForm({ ...form, analyticsEnabled: v })}
              aria-label="analytics"
            />
            Analytics enabled
          </label>
        </div>
        <Button onClick={save} loading={saving}>
          Save profile
        </Button>
      </Card>

      <Card className="space-y-5">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Globe className="h-5 w-5 text-violet-300" /> Custom domain
        </h2>
        <Field
          label="Your domain"
          hint="Add a CNAME record in your DNS: bio → your LinkForge deployment domain, then save the domain here."
        >
          <Input
            placeholder="bio.example.com"
            value={form.customDomain}
            onChange={(e) => setForm({ ...form, customDomain: e.target.value })}
          />
        </Field>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 font-mono text-xs leading-relaxed text-zinc-400">
          <p className="text-zinc-300"># DNS setup</p>
          <p>TYPE&nbsp;&nbsp;NAME&nbsp;&nbsp;VALUE</p>
          <p>CNAME&nbsp;&nbsp;bio&nbsp;&nbsp;&nbsp;your-app.vercel.app</p>
          <p className="mt-2 text-zinc-500"># Remember to also add the custom domain in your hosting dashboard (Vercel/Cloudflare)</p>
        </div>
        <Button onClick={save} loading={saving} variant="secondary">
          Save domain
        </Button>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-display text-lg font-semibold">SEO</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Meta title" hint="Leave blank to use display name">
            <Input
              maxLength={120}
              value={form.seoTitle}
              onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
            />
          </Field>
          <Field label="Meta description">
            <Input
              maxLength={300}
              value={form.seoDescription}
              onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
            />
          </Field>
        </div>
        <Button onClick={save} loading={saving} variant="secondary">
          Save SEO
        </Button>
      </Card>

      <SecurityCard />
      <Card className="p-6 border border-violet-500/20 bg-gradient-to-r from-violet-500/5 to-fuchsia-500/5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-400" />
              Brand & Appearance Studio
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Customize your profile typography (8 Google Fonts), card styles, atmosphere effects, and button shapes with real-time live phone preview.
            </p>
          </div>
          <a
            href="/dashboard/appearance"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors whitespace-nowrap shadow-sm shadow-violet-500/25"
          >
            Open Appearance Studio
          </a>
        </div>
      </Card>
      <DangerZone />
    </div>
  );
}

// ---- Privacy Tab -----------------------------------------------------------------
function PrivacyTab({ profile }: { profile: ProfileShape }) {
  const [newPassword, setNewPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [privacyForm, setPrivacyForm] = useState({
    noIndex: profile.noIndex,
    hidePublicStats: profile.hidePublicStats,
  });
  const [ann, setAnn] = useState<AnnouncementShape>(
    profile.announcement ?? { text: "", emoji: "", url: "", expiresAt: "" },
  );
  const [saving, setSaving] = useState(false);

  async function savePrivacy() {
    setSaving(true);
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          ...privacyForm,
          ...(newPassword ? { profilePassword: newPassword } : {}),
        }),
      });
      toast.success("Privacy settings saved successfully");
      setNewPassword("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function removePassword() {
    setSaving(true);
    try {
      await api("/api/profile", { method: "PATCH", body: JSON.stringify({ profilePassword: "" }) });
      toast.success("Password removed successfully");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function saveAnnouncement() {
    setSaving(true);
    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          announcement: ann.text.trim()
            ? {
                text: ann.text.trim(),
                emoji: ann.emoji?.trim() || undefined,
                url: ann.url?.trim() || undefined,
                expiresAt: ann.expiresAt || undefined,
              }
            : null,
        }),
      });
      toast.success("Announcement saved successfully");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* 🔒 Password Protection */}
      <Card className="space-y-5">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Shield className="h-5 w-5 text-violet-300" /> Profile Password
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Visitors must enter this password before viewing your profile.
          </p>
        </div>
        {profile.hasPassword && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <Shield className="h-4 w-4 text-emerald-400 shrink-0" />
            <p className="text-sm text-emerald-300">Password protection is active. Visitors must unlock your profile.</p>
            <Button variant="ghost" onClick={removePassword} loading={saving} className="ml-auto shrink-0">
              Remove
            </Button>
          </div>
        )}
        <Field label={profile.hasPassword ? "Change password" : "Set password"} hint="Min 4 characters">
          <div className="relative">
            <Input
              type={showPass ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
            >
              {showPass ? "🙈" : "👁️"}
            </button>
          </div>
        </Field>
        <Button onClick={savePrivacy} loading={saving} disabled={!newPassword}>
          {profile.hasPassword ? "Update password" : "Set password"}
        </Button>
      </Card>

      {/* 🔍 SEO & Visibility */}
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Visibility & Analytics</h2>
        <div className="space-y-3">
          <label className="flex items-center gap-3 text-sm text-zinc-300 cursor-pointer">
            <Switch
              checked={privacyForm.noIndex}
              onCheckedChange={(v) => setPrivacyForm({ ...privacyForm, noIndex: v })}
              aria-label="noindex"
            />
            <div>
              <span className="font-medium">Hide from search engines</span>
              <p className="text-xs text-zinc-500">Prevents search engines from indexing your profile (noindex)</p>
            </div>
          </label>
          <label className="flex items-center gap-3 text-sm text-zinc-300 cursor-pointer">
            <Switch
              checked={privacyForm.hidePublicStats}
              onCheckedChange={(v) => setPrivacyForm({ ...privacyForm, hidePublicStats: v })}
              aria-label="hidePublicStats"
            />
            <div>
              <span className="font-medium">Hide view counters on public page</span>
              <p className="text-xs text-zinc-500">Hides view and click statistics from public visitors</p>
            </div>
          </label>
        </div>
        <Button onClick={savePrivacy} loading={saving} variant="secondary">
          Save visibility settings
        </Button>
      </Card>

      {/* 📢 Announcement Banner */}
      <Card className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <Megaphone className="h-5 w-5 text-violet-300" /> Announcement Banner
        </h2>
        <p className="text-sm text-zinc-400">
          Display a highlighted notification banner at the top of your profile (announcements, launches, events).
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Emoji (optional)">
            <Input
              maxLength={4}
              placeholder="🎉"
              value={ann.emoji ?? ""}
              onChange={(e) => setAnn({ ...ann, emoji: e.target.value })}
            />
          </Field>
          <Field label="Link URL (optional)">
            <Input
              placeholder="https://..."
              value={ann.url ?? ""}
              onChange={(e) => setAnn({ ...ann, url: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Announcement text" hint="Max 160 characters">
          <Textarea
            maxLength={160}
            placeholder="🚀 New collection launch! Click here"
            value={ann.text}
            onChange={(e) => setAnn({ ...ann, text: e.target.value })}
          />
        </Field>
        <Field label="Expires at (optional)" hint="The announcement banner will automatically disappear after this date and time">
          <Input
            type="datetime-local"
            value={ann.expiresAt ?? ""}
            onChange={(e) => setAnn({ ...ann, expiresAt: e.target.value })}
          />
        </Field>
        <div className="flex gap-2">
          <Button onClick={saveAnnouncement} loading={saving}>
            Save announcement
          </Button>
          {profile.announcement && (
            <Button
              variant="ghost"
              onClick={() => {
                setAnn({ text: "", emoji: "", url: "", expiresAt: "" });
                saveAnnouncement();
              }}
            >
              Remove
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function SecurityCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function updatePassword() {
    if (!newPassword || newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      await api("/api/account", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast.success("Password changed successfully");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-4">
      <h2 className="font-display text-lg font-semibold">Change Password</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current password">
          <Input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="••••••••"
          />
        </Field>
        <Field label="New password" hint="Min 8 chars with letter & number">
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="••••••••"
          />
        </Field>
      </div>
      <Button
        variant="secondary"
        onClick={updatePassword}
        loading={saving}
        disabled={!newPassword}
      >
        Update Password
      </Button>
    </Card>
  );
}

function DangerZone() {
  const [busy, setBusy] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function signOutEverywhere() {
    setBusy(true);
    try {
      await api("/api/auth/logout-all", { method: "POST" });
      window.location.href = "/login";
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (deleteConfirmText.trim() !== "DELETE") {
      toast.error("Please type DELETE to confirm");
      return;
    }
    setDeleting(true);
    try {
      await api("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ confirmText: "DELETE" }),
      });
      toast.success("Your account and all associated data have been permanently deleted.");
      window.location.href = "/signup";
    } catch (err) {
      toast.error((err as Error).message);
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="border-amber-500/20">
        <h2 className="font-display text-lg font-semibold text-amber-300">Sessions</h2>
        <p className="mt-1.5 text-sm text-zinc-500">
          Immediately terminate active sessions across all devices and browsers.
        </p>
        <Button variant="secondary" className="mt-4" onClick={signOutEverywhere} loading={busy}>
          <LogOut className="h-4 w-4" /> Sign out everywhere
        </Button>
      </Card>

      <Card className="border-red-500/30 bg-red-950/10">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-red-500/10 p-2 text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h2 className="font-display text-lg font-semibold text-red-300">
              Permanently Delete Account
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Your account, profile handle, links, analytics data, and all uploaded media files will be permanently deleted. This action is irreversible.
            </p>

            {!deleteConfirmOpen ? (
              <Button
                variant="danger"
                className="mt-4"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" /> Delete My Account
              </Button>
            ) : (
              <div className="mt-4 space-y-3 rounded-2xl border border-red-500/30 bg-black/40 p-4">
                <p className="text-xs font-medium text-red-300">
                  Type <span className="font-mono font-bold text-white">DELETE</span> below to confirm:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="max-w-xs border-red-500/40 text-red-100 placeholder:text-zinc-600 focus:border-red-400"
                    autoFocus
                  />
                  <Button
                    variant="danger"
                    disabled={deleteConfirmText !== "DELETE"}
                    loading={deleting}
                    onClick={deleteAccount}
                  >
                    Confirm Permanent Delete
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={deleting}
                    onClick={() => {
                      setDeleteConfirmOpen(false);
                      setDeleteConfirmText("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

// ---- Avatar -----------------------------------------------------------------------
function AvatarTab({ profile }: { profile: ProfileShape }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlMode, setUrlMode] = useState(false);
  const [url, setUrl] = useState(profile.avatarUrl ?? "");
  const [busy, setBusy] = useState(false);

  async function upload(file: globalThis.File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { error?: string; provider?: string };
      if (!res.ok) throw new Error(data.error ?? "Upload failed");
      toast.success(`Avatar uploaded successfully (${data.provider})`);
      window.location.reload();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveUrl() {
    setBusy(true);
    try {
      await api("/api/profile", { method: "PATCH", body: JSON.stringify({ avatarUrl: url }) });
      toast.success("Avatar saved successfully");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-6">
      <div className="flex items-center gap-5">
        <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-violet-400/50 bg-white/5">
          {profile.avatarUrl ? (
             
            <img src={profile.avatarUrl} alt="avatar" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-2xl font-bold text-violet-300">
              {profile.displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div>
          <h2 className="font-display text-lg font-semibold">Profile avatar</h2>
          <p className="text-sm text-zinc-500">JPG/PNG/WebP/GIF · max 2 MB</p>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void upload(f);
        }}
      />
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={() => fileRef.current?.click()} loading={busy}>
          <Upload className="h-4 w-4" /> Upload image
        </Button>
        <Button variant="ghost" onClick={() => setUrlMode(!urlMode)}>
          {urlMode ? "Hide URL mode" : "Use image URL instead"}
        </Button>
      </div>
      {urlMode ? (
        <div className="flex gap-2.5">
          <Input placeholder="https://.../avatar.png" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button variant="secondary" onClick={saveUrl} loading={busy}>
            Save
          </Button>
        </div>
      ) : null}
      <p className="text-xs text-zinc-600">
        Storage provider configured via <code className="rounded bg-white/5 px-1.5 py-0.5">STORAGE_PROVIDER</code> env (local / B2 / R2 / S3 / MinIO / Vercel Blob)
      </p>
    </Card>
  );
}

// ---- Data (export / import) ---------------------------------------------------------
function DataTab() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function importJson(file: globalThis.File) {
    setBusy(true);
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as unknown;
      const data = await api<{ linksImported: number }>("/api/profile/import", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success(`${data.linksImported} links imported successfully`);
      setTimeout(() => window.location.reload(), 800);
    } catch (err) {
      toast.error(`Import failed: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="space-y-6">
      <h2 className="font-display text-lg font-semibold">Export / Import</h2>
      <p className="text-sm leading-relaxed text-zinc-500">
        Your data belongs to you — export or restore your profile and all links in portable JSON format. Compatible with backups and migrations.
      </p>
      <div className="flex flex-wrap gap-2.5">
        <a href="/api/profile/export" download>
          <Button variant="secondary">
            <Download className="h-4 w-4" /> Export JSON
          </Button>
        </a>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importJson(f);
          }}
        />
        <Button variant="outline" onClick={() => fileRef.current?.click()} loading={busy}>
          <Upload className="h-4 w-4" /> Import JSON
        </Button>
      </div>
      <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-xs text-amber-200">
        Importing will replace your existing links — exporting a backup beforehand is strongly recommended.
      </p>
    </Card>
  );
}

// ---- Webhooks ------------------------------------------------------------------------
function WebhooksTab({ initialHooks }: { initialHooks: WebhookRow[] }) {
  const [hooks, setHooks] = useState(initialHooks);
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>(["click", "subscribe", "inquiry"]);
  const [busy, setBusy] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  async function add() {
    setBusy(true);
    try {
      const eventsToSend = selectedEvents.length > 0 ? selectedEvents : ["click"];
      const data = await api<{ webhook: { id: string; url: string; secret: string; events: string; isActive: boolean } }>(
        "/api/webhooks",
        { method: "POST", body: JSON.stringify({ url, events: eventsToSend }) },
      );
      setHooks((prev) => [
        {
          id: data.webhook.id,
          url: data.webhook.url,
          events: eventsToSend,
          isActive: true,
          secretPreview: `${data.webhook.secret.slice(0, 6)}…`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setNewSecret(data.webhook.secret);
      setUrl("");
      toast.success("Webhook added successfully");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(id: string, isActive: boolean) {
    setHooks((prev) => prev.map((h) => (h.id === id ? { ...h, isActive } : h)));
    try {
      await api(`/api/webhooks/${id}`, { method: "PATCH", body: JSON.stringify({ isActive }) });
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  async function remove(id: string) {
    setHooks((prev) => prev.filter((h) => h.id !== id));
    try {
      await api(`/api/webhooks/${id}`, { method: "DELETE" });
      toast.success("Webhook deleted successfully");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const [testingId, setTestingId] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<"gas" | "discord" | "slack" | "stoat" | null>("gas");
  const [codeCopied, setCodeCopied] = useState(false);

  const GAS_CODE = `function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    
    // Auto-create bold headers on first run
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(["Timestamp", "Event", "Title / Detail", "URL / Slug", "Raw JSON Data"]);
      sheet.getRange("A1:E1").setFontWeight("bold").setBackground("#8b5cf6").setFontColor("#ffffff");
      sheet.setFrozenRows(1);
    }
    
    var raw = e.postData.contents;
    var data = JSON.parse(raw);
    
    var timestamp = Utilities.formatDate(new Date(), "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss");
    var event = data.event || "unknown";
    var title = data.title || data.name || data.displayName || data.message || "N/A";
    var url = data.url || data.slug || "N/A";
    
    // Append event row to Google Sheet
    sheet.appendRow([timestamp, event, title, url, raw]);
    
    return ContentService.createTextOutput(JSON.stringify({ status: "success" }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ status: "error", message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

  async function test(id: string) {
    setTestingId(id);
    try {
      const res = await api<{ success: boolean; statusCode?: number; latencyMs?: number; error?: string }>("/api/webhooks/test", {
        method: "POST",
        body: JSON.stringify({ id }),
      });
      if (res.success) {
        toast.success(`✅ Delivery verified! Receiver replied HTTP ${res.statusCode || 200} in ${res.latencyMs || 0}ms`);
      } else {
        toast.error(`❌ Delivery failed: ${res.error || `HTTP ${res.statusCode}`} (${res.latencyMs || 0}ms)`);
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setTestingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Add webhook</h2>
          {/* Quick Platform Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-zinc-500 font-medium">Platform Guides:</span>
            {[
              { id: "gas" as const, label: "Google Sheets", placeholder: "https://script.google.com/macros/s/.../exec" },
              { id: "discord" as const, label: "Discord", placeholder: "https://discord.com/api/webhooks/..." },
              { id: "slack" as const, label: "Slack", placeholder: "https://hooks.slack.com/services/..." },
              { id: "stoat" as const, label: "Stoat / Custom", placeholder: "https://api.example.com/hooks/linkforge" },
            ].map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setUrl(preset.placeholder);
                  setActivePreset(preset.id);
                  toast.info(`Opened ${preset.label} instructions below`);
                }}
                className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                  activePreset === preset.id
                    ? "border-violet-400 bg-violet-500/20 text-white"
                    : "border-white/10 bg-white/5 text-zinc-300 hover:border-violet-400/50 hover:bg-violet-500/10 hover:text-white"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-zinc-500">
          LinkForge automatically adapts payloads for <strong>Discord</strong> (rich embeds), <strong>Google Apps Script / Sheets</strong> (safe redirect logging), <strong>Slack</strong>, and <strong>Stoat / Custom REST</strong> with HMAC-SHA256 signing (<code className="rounded bg-white/5 px-1.5 py-0.5 text-xs">X-LinkForge-Signature</code>).
        </p>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Input placeholder="https://discord.com/api/webhooks/... or https://script.google.com/..." value={url} onChange={(e) => setUrl(e.target.value)} />
          <Button onClick={add} loading={busy} disabled={!url.trim()} className="sm:w-32">
            <Plug className="h-4 w-4" /> Add
          </Button>
        </div>

        {/* Multi-event trigger selection pills */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs text-zinc-400 font-medium">Trigger events:</span>
          {[
            { id: "click", label: "🖱️ Clicks", desc: "Link clicks" },
            { id: "subscribe", label: "📬 Subscribers", desc: "New newsletter signups" },
            { id: "inquiry", label: "💼 Inquiries", desc: "Brand inquiries" },
            { id: "view", label: "👀 Views", desc: "Profile page visits" },
          ].map((ev) => {
            const active = selectedEvents.includes(ev.id);
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  setSelectedEvents((prev) =>
                    active
                      ? prev.length > 1
                        ? prev.filter((x) => x !== ev.id)
                        : prev
                      : [...prev, ev.id],
                  );
                }}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-medium border transition-all flex items-center gap-1.5",
                  active
                    ? "border-violet-500/80 bg-violet-500/20 text-white shadow-sm shadow-violet-500/10"
                    : "border-white/10 bg-white/5 text-zinc-400 hover:text-zinc-200 hover:bg-white/10",
                )}
                title={ev.desc}
              >
                <span>{ev.label}</span>
                {active && <Check className="w-3 h-3 text-violet-300" />}
              </button>
            );
          })}
        </div>

        {/* 📖 Platform Quickstart & Deployment Guide */}
        {activePreset && (
          <div className="rounded-xl border border-violet-500/30 bg-violet-950/20 p-4 space-y-3">
            {activePreset === "gas" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                    <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                      Google Sheets (Apps Script) Setup in 60 Seconds
                    </h3>
                  </div>
                  <a
                    href="https://sheets.new"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-violet-300 hover:text-white underline"
                  >
                    Open sheets.new <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <ol className="text-xs text-zinc-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>Nayi Google Sheet banayein ➔ Menu mein <strong>Extensions ➔ Apps Script</strong> par click karein.</li>
                  <li>Wahan pehle se likhe code ko delete karke neeche diya gaya code paste karein:</li>
                </ol>
                <div className="relative">
                  <pre className="bg-black/60 border border-white/10 rounded-lg p-3 text-[11px] font-mono text-zinc-300 overflow-x-auto max-h-36">
                    {GAS_CODE}
                  </pre>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      void navigator.clipboard.writeText(GAS_CODE);
                      setCodeCopied(true);
                      setTimeout(() => setCodeCopied(false), 2000);
                      toast.success("Apps Script code copied to clipboard!");
                    }}
                    className="absolute top-2 right-2 text-xs"
                  >
                    {codeCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {codeCopied ? "Copied!" : "Copy Code"}
                  </Button>
                </div>
                <ol start={3} className="text-xs text-zinc-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>Right top corner mein <strong>Deploy ➔ New deployment</strong> chunein.</li>
                  <li>Gear icon (⚙️) par click karke <strong>Web app</strong> chunein.</li>
                  <li><strong>Who has access:</strong> <span className="text-amber-300 font-semibold">&quot;Anyone&quot;</span> chunein (⚠️ mandatory for LinkForge to connect).</li>
                  <li><strong>Deploy</strong> dabayein ➔ Google dwara diya gaya <strong>Web App URL</strong> copy karke upar input box mein paste karein!</li>
                </ol>
              </div>
            )}

            {activePreset === "discord" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#5865F2]" />
                  <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Discord Channel Setup</h3>
                </div>
                <ol className="text-xs text-zinc-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>Discord server mein us channel ke gear icon (⚙️) <strong>Channel Settings ➔ Integrations</strong> par jayein.</li>
                  <li><strong>Webhooks ➔ New Webhook</strong> banayein aur channel select karein.</li>
                  <li><strong>Copy Webhook URL</strong> par click karke upar paste karein. LinkForge har click par beautiful violet embed notification bhejega!</li>
                </ol>
              </div>
            )}

            {activePreset === "slack" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E01E5A]" />
                  <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Slack Channel Setup</h3>
                </div>
                <ol className="text-xs text-zinc-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                  <li>Slack workspace mein <strong>Incoming WebHooks</strong> app enable karein.</li>
                  <li>Target channel choose karke Webhook URL generate karein.</li>
                  <li>Webhook URL ko upar paste karein aur Add dabayein!</li>
                </ol>
              </div>
            )}

            {activePreset === "stoat" && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-violet-400" />
                  <h3 className="text-xs font-semibold text-white uppercase tracking-wider">Stoat / Revolt Webhook Guide</h3>
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Stoat (Revolt) channel settings mein jakar <strong>Integrations ➔ Webhooks</strong> se webhook URL generate karein. LinkForge automatically markdown alert format karke chat channel mein post karta hai.
                </p>
                <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 space-y-1">
                  <p className="text-[11px] text-zinc-400">
                    💡 <strong>Endpoint Tip:</strong> Stoat Webhook API URL <code className="text-violet-300 font-mono">https://api.stoat.chat/webhooks/&lt;id&gt;/&lt;token&gt;</code> hota hai. Agar aapne <code className="text-zinc-400 font-mono">https://stoat.chat/webhooks/...</code> copy kiya hai, toh LinkForge use automatically <code className="text-emerald-400 font-mono">api.stoat.chat</code> par route karke channel message deliver karega!
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {newSecret ? (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Signing secret — copy this now, it will not be shown again
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-emerald-100">
                {newSecret}
              </code>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(newSecret);
                  toast.success("Secret copied to clipboard");
                }}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="space-y-2.5">
        {hooks.map((hook) => {
          const isDiscord = urlMatchesHost(hook.url, PLATFORM_HOSTS.discord);
          const isGAS = urlMatchesHost(hook.url, PLATFORM_HOSTS.googleScript);
          const isSlack = urlMatchesHost(hook.url, PLATFORM_HOSTS.slack);
          const isStoat = urlMatchesHost(hook.url, PLATFORM_HOSTS.stoat);
          return (
            <Card key={hook.id} className="flex flex-wrap items-center gap-3 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium">{hook.url}</p>
                  {isDiscord && <span className="rounded bg-[#5865F2]/20 border border-[#5865F2]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#5865F2]">Discord</span>}
                  {isGAS && <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">Google Sheets</span>}
                  {isSlack && <span className="rounded bg-[#E01E5A]/20 border border-[#E01E5A]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#E01E5A]">Slack</span>}
                  {isStoat && <span className="rounded bg-violet-500/20 border border-violet-500/40 px-1.5 py-0.5 text-[10px] font-bold text-violet-300">Stoat</span>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {hook.events.map((e) => (
                    <Badge key={e} tone="violet">{e}</Badge>
                  ))}
                  <span className="font-mono text-[10px] text-zinc-600">secret: {hook.secretPreview}</span>
                </div>
              </div>
              <Switch checked={hook.isActive} onCheckedChange={(v) => toggle(hook.id, v)} aria-label="toggle webhook" />
              <Button variant="outline" size="sm" onClick={() => test(hook.id)} disabled={testingId === hook.id}>
                {testingId === hook.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Test"}
              </Button>
              <Button variant="danger" size="icon" onClick={() => remove(hook.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </Card>
          );
        })}
        {hooks.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-600">
            No webhooks configured yet — add your first webhook above
          </p>
        ) : null}
      </div>

      {/* 💡 Webhook Practical Guide & Value Proposition */}
      <Card className="border border-violet-500/20 bg-violet-500/[0.03] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-white">Why use Webhooks? (Webhook lagane se kya fayada?)</h3>
              <p className="text-xs text-zinc-400">Zero polling, instant push notifications to your favorite tools</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowGuide(!showGuide)}
            className="text-xs text-zinc-400 hover:text-white"
          >
            {showGuide ? <ChevronUp className="h-4 w-4 mr-1" /> : <ChevronDown className="h-4 w-4 mr-1" />}
            {showGuide ? "Hide Guide" : "Show Guide"}
          </Button>
        </div>

        {showGuide && (
          <div className="pt-3 border-t border-white/5 space-y-3 text-xs text-zinc-300">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#5865F2]" /> Discord Instant Alerts
                </p>
                <p className="text-zinc-400 leading-relaxed text-[11px]">
                  Jab koi visitor aapke course, product ya media kit link par click karta hai, LinkForge Discord channel mein rich embed notification bhejta hai.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Google Sheets Auto-Sync
                </p>
                <p className="text-zinc-400 leading-relaxed text-[11px]">
                  Google Apps Script webhook se har lead download, visitor click aur brand deal inquiry automatically ek Google Sheet spreadsheet mein sync ho jati hai.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#E01E5A]" /> Slack / CRM Automation
                </p>
                <p className="text-zinc-400 leading-relaxed text-[11px]">
                  Zapier, Make ya Slack se connect karke instant leads alert aur automatic welcome email sequence trigger kar sakte hain.
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

// ---- API keys ---------------------------------------------------------------------------
function ApiKeysTab({ initialKeys }: { initialKeys: ApiKeyRow[] }) {
  const [keys, setKeys] = useState(initialKeys);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [showKeyGuide, setShowKeyGuide] = useState(false);

  async function create() {
    setBusy(true);
    try {
      const data = await api<{ key: ApiKeyRow; rawKey: string }>("/api/keys", {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setKeys((prev) => [{ ...data.key, lastUsedAt: null, revoked: false }, ...prev]);
      setNewKey(data.rawKey);
      setName("");
      toast.success("API key created successfully");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: string) {
    setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, revoked: true } : k)));
    try {
      await api(`/api/keys/${id}`, { method: "DELETE" });
      toast.success("API key revoked");
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <h2 className="font-display text-lg font-semibold">Create API key</h2>
        <p className="text-sm text-zinc-500">
          REST API for third-party integrations and headless access: <code className="rounded bg-white/5 px-1.5 py-0.5 text-xs">GET /api/v1/profile</code>,{" "}
          <code className="rounded bg-white/5 px-1.5 py-0.5 text-xs">GET/POST /api/v1/links</code> —{" "}
          header: <code className="rounded bg-white/5 px-1.5 py-0.5 text-xs">Authorization: Bearer lfk_...</code>
        </p>
        <div className="flex gap-2.5">
          <Input placeholder="Key name (e.g. mobile app)" value={name} onChange={(e) => setName(e.target.value)} />
          <Button onClick={create} loading={busy} disabled={!name.trim()} className="shrink-0">
            <KeyRound className="h-4 w-4" /> Create
          </Button>
        </div>
        {newKey ? (
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              API Key — copy this now, it will not be shown again
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-emerald-100">
                {newKey}
              </code>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(newKey);
                  toast.success("API key copied to clipboard");
                }}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <div className="space-y-2.5">
        {keys.map((key) => (
          <Card key={key.id} className="flex flex-wrap items-center gap-3 py-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{key.name}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <code className="font-mono text-[11px] text-zinc-500">{key.prefix}…</code>
                {key.revoked ? <Badge tone="amber">revoked</Badge> : <Badge tone="green">active</Badge>}
                <span className="text-[10px] text-zinc-600">
                  {key.lastUsedAt ? `last used ${new Date(key.lastUsedAt).toLocaleDateString()}` : "never used"}
                </span>
              </div>
            </div>
            {!key.revoked ? (
              <Button variant="danger" size="sm" onClick={() => revoke(key.id)}>
                Revoke
              </Button>
            ) : null}
          </Card>
        ))}
        {keys.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-600">
            No API keys yet — generate your first key above
          </p>
        ) : null}
      </div>

      {/* 💡 API Key Practical Guide & Ready Snippets */}
      <Card className="border border-violet-500/20 bg-violet-500/[0.03] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/20 text-violet-300">
              <Terminal className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-white">What can you do with an API Key? (API Key se kya karein?)</h3>
              <p className="text-xs text-zinc-400">Automate your bio links programmatically without browser login</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowKeyGuide(!showKeyGuide)}
            className="text-xs text-zinc-400 hover:text-white"
          >
            {showKeyGuide ? <ChevronUp className="h-4 w-4 mr-1" /> : <ChevronDown className="h-4 w-4 mr-1" />}
            {showKeyGuide ? "Hide Guide" : "Show Guide"}
          </Button>
        </div>

        {showKeyGuide && (
          <div className="pt-3 border-t border-white/5 space-y-3 text-xs text-zinc-300">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white">1. Add Link via cURL (Terminal)</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    onClick={() => {
                      void navigator.clipboard.writeText(`curl -X POST https://linkforge-demo.vercel.app/api/v1/links \\\n  -H "Authorization: Bearer YOUR_API_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"title": "Latest Video", "url": "https://youtube.com/watch?v=xyz", "type": "youtube"}'`);
                      toast.success("cURL example copied!");
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </Button>
                </div>
                <pre className="p-2 rounded bg-black/60 font-mono text-[10px] text-violet-300 overflow-x-auto">
{`curl -X POST /api/v1/links \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Latest Video","url":"https://...","type":"youtube"}'`}
                </pre>
              </div>

              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white">2. Fetch Profile & Links (Node/Python)</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[10px]"
                    onClick={() => {
                      void navigator.clipboard.writeText(`const res = await fetch("https://linkforge-demo.vercel.app/api/v1/profile", {\n  headers: { Authorization: "Bearer YOUR_API_KEY" },\n});\nconst data = await res.json();\nconsole.log(data);`);
                      toast.success("JS fetch snippet copied!");
                    }}
                  >
                    <Copy className="h-3 w-3 mr-1" /> Copy
                  </Button>
                </div>
                <pre className="p-2 rounded bg-black/60 font-mono text-[10px] text-emerald-300 overflow-x-auto">
{`fetch("/api/v1/profile", {
  headers: { Authorization: "Bearer YOUR_KEY" }
}).then(r => r.json()).then(console.log);`}
                </pre>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                <strong className="text-zinc-200">GitHub Actions & Cron Jobs:</strong> Roz subah automatically naye blog posts ya YouTube videos LinkForge bio par add/update karne ke liye aap GitHub Actions workflow mein ye API call chala sakte hain.
              </p>
              <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                <p className="font-semibold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#E01E5A]" /> Slack / CRM Automation
                </p>
                <p className="text-zinc-400 leading-relaxed text-[11px]">
                  Zapier, Make ya Slack se connect karke instant leads alert aur automatic welcome email sequence trigger kar sakte hain.
                </p>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}


// ---- Monetization & UPI -----------------------------------------------------------
function MonetizationTab({ profile }: { profile: ProfileShape }) {
  const [form, setForm] = useState({
    upiId: profile.upiId ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api("/api/profile", { method: "PATCH", body: JSON.stringify(form) });
      toast.success("Monetization settings saved.");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Card className="space-y-5">
        <h2 className="font-display text-lg font-semibold">Payment Integrations</h2>
        <p className="text-sm text-zinc-400">Configure direct checkout and tip jar payments.</p>
        <div className="space-y-4">
          <Field label="Global UPI ID (India)" hint="Receive 0% fee payments directly via Google Pay, PhonePe, and Paytm.">
            <Input
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              placeholder="e.g. creator@okicici"
            />
          </Field>
          <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-start gap-2.5">
            <Sparkles className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              When a visitor buys your digital product or sends a tip, the payment will go directly to this UPI ID instantly.
            </p>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={save} loading={saving} variant="primary">
            Save Payments
          </Button>
        </div>
      </Card>
    </div>
  );
}

// ---- Pixels & CRM -----------------------------------------------------------------
function PixelsTab({ profile }: { profile: ProfileShape }) {
  const [form, setForm] = useState({
    metaPixelId: profile.metaPixelId ?? "",
    tiktokPixelId: profile.tiktokPixelId ?? "",
    googleAnalyticsId: profile.googleAnalyticsId ?? "",
    mailchimpApiKey: profile.mailchimpApiKey ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api("/api/profile", { method: "PATCH", body: JSON.stringify(form) });
      toast.success("Marketing settings saved.");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <Card className="space-y-5">
        <h2 className="font-display text-lg font-semibold">Retargeting Pixels</h2>
        <p className="text-sm text-zinc-400">Track visitors and run retargeting ads.</p>
        <div className="space-y-4">
          <Field label="Meta (Facebook) Pixel ID">
            <Input
              value={form.metaPixelId}
              onChange={(e) => setForm({ ...form, metaPixelId: e.target.value })}
              placeholder="e.g. 123456789012345"
            />
          </Field>
          <Field label="TikTok Pixel ID">
            <Input
              value={form.tiktokPixelId}
              onChange={(e) => setForm({ ...form, tiktokPixelId: e.target.value })}
              placeholder="e.g. CXXXXXX..."
            />
          </Field>
          <Field label="Google Analytics (G-XXXXXXX)">
            <Input
              value={form.googleAnalyticsId}
              onChange={(e) => setForm({ ...form, googleAnalyticsId: e.target.value })}
              placeholder="e.g. G-ABC123XYZ"
            />
          </Field>
        </div>
      </Card>

      <Card className="space-y-5">
        <h2 className="font-display text-lg font-semibold">Email CRM Sync</h2>
        <p className="text-sm text-zinc-400">Automatically sync lead magnet subscribers to your CRM.</p>
        <div className="space-y-4">
          <Field label="Mailchimp API Key">
            <Input
              type="password"
              value={form.mailchimpApiKey}
              onChange={(e) => setForm({ ...form, mailchimpApiKey: e.target.value })}
              placeholder="e.g. xyz123-us21"
            />
          </Field>
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={save} loading={saving} variant="primary">
            Save Integrations
          </Button>
        </div>
      </Card>
    </div>
  );
}
