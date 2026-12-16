// Usage: node scripts/screenshots.mjs [slug ...]
// Captures a screenshot + meta description for each project in projects.json.
import { chromium } from "playwright";
import fs from "node:fs";

const projects = JSON.parse(fs.readFileSync("public/projects.json", "utf8"));
const only = process.argv.slice(2);
fs.mkdirSync("public/shots", { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const meta = {};

for (const p of projects) {
  if (only.length && !only.includes(p.slug)) continue;
  const page = await ctx.newPage();
  try {
    await page.goto(p.url, { waitUntil: "networkidle", timeout: 45000 });
  } catch {
    await page.goto(p.url, { waitUntil: "load", timeout: 45000 });
  }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `public/shots/${p.slug}.jpg`, type: "jpeg", quality: 82, timeout: 90000, animations: "disabled" });
  meta[p.slug] = {
    title: await page.title(),
    description: await page.evaluate(
      () => document.querySelector('meta[name="description"],meta[property="og:description"]')?.content || ""
    ),
  };
  console.log(p.slug, meta[p.slug]);
  await page.close();
}

await browser.close();

