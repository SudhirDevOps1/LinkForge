// 🔓 /api/profile/unlock — password-protected profile ke liye visitor unlock
// Visitor POST karta hai { slug, password } → bcrypt compare → signed cookie set
import { eq } from "drizzle-orm";
import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { ApiError, assertSameOrigin, guardRateLimitDual, handle, json } from "@/lib/api";
import { createProfileUnlockToken, profileUnlockCookieName } from "@/lib/profile-gate";

// Dummy bcrypt hash — profile na milne par bhi hash compare chalta hai taaki
// timing se ye pata na chale ki slug exist karta hai ya nahi.
let dummyHashPromise: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  if (!dummyHashPromise) dummyHashPromise = hash("linkforge-dummy-password", 10);
  return dummyHashPromise;
}

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);

  const body = (await req.json().catch(() => ({}))) as { slug?: string; password?: string };
  const slug = (body.slug ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  if (!slug || !password) {
    return json({ error: "Handle and password are required" }, { status: 400 });
  }

  // Brute-force protection: 10/min per IP, 5/15min per target handle
  await guardRateLimitDual(req, "profile:unlock", slug, 10, 5, 15 * 60_000);

  const [profile] = await db
    .select({ id: profiles.id, profilePassword: profiles.profilePassword })
    .from(profiles)
    .where(eq(profiles.slug, slug))
    .limit(1);

  if (!profile || !profile.profilePassword) {
    // Timing-safe: fake compare chalao phir same generic error do
    await compare(password, await getDummyHash());
    throw new ApiError(401, "Invalid handle or password");
  }

  const valid = await compare(password, profile.profilePassword);
  if (!valid) {
    throw new ApiError(401, "Invalid handle or password");
  }

  // Signed, short-lived cookie so visitor doesn't have to re-enter on refresh
  const token = createProfileUnlockToken(profile.id);
  const jar = await cookies();
  jar.set(profileUnlockCookieName(profile.id), token.value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: token.maxAgeSeconds,
    path: "/",
  });

  return json({ ok: true });
});
