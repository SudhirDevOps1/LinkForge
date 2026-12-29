import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("/tmp/pw/node_modules/playwright");

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3000";

async function waitForServer(url, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for server at ${url}`);
}

const server = spawn("pnpm", ["start", "-p", "3000", "-H", "127.0.0.1"], {
  stdio: "inherit",
  env: { ...process.env, PORT: "3000" },
});

try {
  await waitForServer(`${BASE_URL}/`);

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  for (const path of ["/", "/docs", "/login", "/signup"]) {
    const res = await page.goto(`${BASE_URL}${path}`, { waitUntil: "domcontentloaded" });
    assert.ok(res && res.status() < 400, `${path} returned status ${res?.status()}`);
    const bodyText = await page.textContent("body");
    assert.ok(bodyText && bodyText.trim().length > 20, `${path} rendered empty body`);
    console.log(`PASS ${path} (${res.status()})`);
  }

  await browser.close();
} finally {
  server.kill("SIGTERM");
}
