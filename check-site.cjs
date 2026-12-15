// Checks the azeo website before it is published. Run from this folder:
//   node check-site.cjs                      (all checks; fails if anything is wrong)
//   node check-site.cjs --allow-pending-operator   (the Operator video files may still be missing)
// Environment: PLAYWRIGHT (path to the playwright package, default "playwright"), PLAYWRIGHT_BROWSERS_PATH as usual,
// SHOTS (screenshot folder, default ../azeo-website-shots, outside the site so it is never published).
// It serves the folder on a loopback port of its own for the browser, opens every page at 360, 768 and 1440 px in light
// and dark, and fails on console errors, requests that leave the site, failed requests, horizontal overflow, broken
// internal links or anchors, images without alt, and any confidential or vendor term in the site's text files.
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");

const ROOT = __dirname;
const SHOTS = process.env.SHOTS || path.join(ROOT, "..", "azeo-website-shots");
const ALLOW_PENDING_OPERATOR = process.argv.includes("--allow-pending-operator");
const PAGES = ["index.html", "suite.html", "demo.html", "contact.html", "404.html"];
const WIDTHS = [360, 768, 1440];
const SCHEMES = ["light", "dark"];
const OPERATOR_FILES = ["operator-demo.mp4", "operator-demo.webm", "operator-poster.jpg", "operator-captions.vtt"]
  .map((f) => "assets/video/" + f);
const IGNORE_DIRS = new Set([".git", "node_modules"]);
const SELF = new Set(); // every file is scanned, this one too (its names are hashed)

const failures = [];
const notes = [];
const fail = (m) => failures.push(m);

// ---- 1. Text scan -------------------------------------------------------------------------------------------------
// Generic patterns, case-insensitive unless marked. Word boundaries keep ordinary words ("administrator") clear.
const TERMS = [
  [/\badmin\b/i, "account name"], [/\bdev\b/i, "account name"],
  [/\blocalhost\b/i, "loopback"], [/\b(?:\d{1,3}\.){3}\d{1,3}\b/, "IP address"],
  [/https?:\/\/[^\s"'<>]*:\d{2,5}\b/i, "address with a port"], [/\bports?\s+\d{3,5}\b/i, "port number"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, "email address"],
  [/\b[A-Z]:[\\/]/, "file path"], [/\\\\[A-Za-z]/, "network path"], [/ProgramData|Program Files|AppData/i, "file path"],
  [/\bpassword\s*[:=]/i, "password"], [/\btoken\s*[:=]/i, "token"],
  [/\bADR[- ]?\d+/i, "internal decision number"], [/\b0\.(?:[1-9]|1[0-9])\.\d+\b/, "internal release number"],
  [/revolutionary|game[- ]chang|AI-powered|cutting[- ]edge|world[- ]class|best[- ]in[- ]class/i, "hype"],
];
// Names that must never appear (server, domain and user names, example plants, vendors and their products) are kept
// here only as salted SHA-256 prefixes, so this public file does not publish them. Every word of every text file is
// hashed and compared: lower-cased for LOWER, as written for EXACT. Add a word: node check-site.cjs --hash <word>.
const crypto = require("crypto");
const wordHash = (w) => crypto.createHash("sha256").update("azeo-site-check:" + w).digest("hex").slice(0, 24);
if (process.argv[2] === "--hash") { console.log(wordHash(process.argv[3])); process.exit(0); }
const LOWER = new Set(["db6c8554f5758391e1273e00", "74de4fd4b0c651fda3307d9e", "8cc406f598d2d5e12b8bac07", "31dd4df043c50cf2517643a6", "cb83f243b83abc49b48f1112", "2d5344c1eb6d02220f468f1a", "19583dd0dda4b552efa047c0", "807e69ba666bd4597b031232", "c19ad89e2a8c968e8621d428", "709a6e0a1cfcfbe68d318086", "0ce6bff006bdb82f18d6c375", "1e98b76fdf273e55b245760b", "c543354dc5a534ea28ecfea4", "a3e71ee6944076d5cb9d2280", "3ef11e40b16dd24516787793", "d96348719e80ded14beb34e1", "91052dd5561ff386f921a1e9", "3cf997d39e4e17cbccf2c995", "3ef09793de284a6377f59706", "fa6e720f3b894a016bfc7fce", "6d8ea914a2e99c3726033ca9", "4c4c4591de0e9470f834d3fc", "60f4cbb89bac21c78cd2f22c", "04566c1b6d9911d513ef3498", "6bd4ebf58055590e03f152f8", "f15af0237e8e374e4dd043a8", "e0d403064d3cc901e2be2106", "3f4a31e6a55eee87c90a9f4e", "f263c729086a29161fd2a31d", "5891d246054aea5fa070d1b6", "1d9e038ffc8675e961ac0265", "a3c86565af00fec45d1062d2", "50e7aa75bc274b87b44a6fcc"]);
const EXACT = new Set(["3ea1bc1c7f31408df378f341", "ebd0f0181b9d18ee4359a495", "f7d52e80641a880519b24096", "d3a28e1a635f0e213f4ce4bd", "716a09732503d26c713eab0f", "d622f193d10ed584a6c4b164", "c8da23d9ad1ad496eeceb589", "cca51c6d19b5b55ebfc3bd5f"]);
function forbiddenWords(line) {
  const found = [];
  for (const tok of line.match(/[A-Za-z0-9_-]+/g) || []) {
    for (const w of new Set([tok, ...tok.split(/[-_]/), tok.replace(/\d+$/, "")])) {
      if (!w) continue;
      if (LOWER.has(wordHash(w.toLowerCase())) || EXACT.has(wordHash(w))) found.push(w);
    }
  }
  return found;
}
const HASH = /\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/; // a git-like hash in visible text
const TEXT_EXT = new Set([".html", ".css", ".js", ".cjs", ".vtt", ".txt", ".xml", ".md", ".svg", ".json"]);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const files = walk(ROOT);
for (const f of files) {
  const rel = path.relative(ROOT, f).split(path.sep).join("/");
  if (SELF.has(rel) || !TEXT_EXT.has(path.extname(f).toLowerCase())) continue;
  const text = fs.readFileSync(f, "utf8");
  text.split(/\r?\n/).forEach((line, i) => {
    for (const [re, what] of rel === "check-site.cjs" ? [] : TERMS) { // its own patterns would match themselves
      const m = line.match(re);
      if (m) fail(`text: ${rel}:${i + 1}: ${what} "${m[0]}"`);
    }
    for (const w of forbiddenWords(line)) fail(`text: ${rel}:${i + 1}: confidential or vendor name "${w}"`);
    // hashes only outside colours and data (skip CSS colour codes and long data lines)
    if (/\.(html|vtt|md|txt)$/.test(rel) && line.length < 400) {
      const m = line.replace(/#[0-9a-fA-F]{3,8}\b/g, "").match(HASH);
      if (m) fail(`text: ${rel}:${i + 1}: looks like a commit hash "${m[0]}"`);
    }
  });
}

// ---- 2. Operator video files --------------------------------------------------------------------------------------
const missingOperator = OPERATOR_FILES.filter((f) => !fs.existsSync(path.join(ROOT, f)));
if (missingOperator.length) {
  const m = `operator video files missing: ${missingOperator.join(", ")}`;
  if (ALLOW_PENDING_OPERATOR) notes.push(m + " (allowed by --allow-pending-operator)"); else fail(m);
}

// ---- 3. Static server for the browser -----------------------------------------------------------------------------
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".vtt": "text/vtt",
  ".xml": "application/xml", ".txt": "text/plain" };
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
      const p = path.normalize(path.join(ROOT, u));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
        res.writeHead(404, { "content-type": "text/html" }); res.end(fs.readFileSync(path.join(ROOT, "404.html"))); return;
      }
      const stat = fs.statSync(p); const type = TYPES[path.extname(p)] || "application/octet-stream";
      const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
      if (range) {
        const start = range[1] ? +range[1] : 0; const end = range[2] ? +range[2] : stat.size - 1;
        res.writeHead(206, { "content-type": type, "content-range": `bytes ${start}-${end}/${stat.size}`, "accept-ranges": "bytes", "content-length": end - start + 1 });
        fs.createReadStream(p, { start, end }).pipe(res);
      } else {
        res.writeHead(200, { "content-type": type, "content-length": stat.size, "accept-ranges": "bytes" });
        fs.createReadStream(p).pipe(res);
      }
    });
    srv.listen(0, "127.0.0.1", () => resolve(srv));
  });
}

// ---- 4. Links and anchors (from the files) ------------------------------------------------------------------------
const htmlFiles = files.filter((f) => f.endsWith(".html")).map((f) => path.relative(ROOT, f).split(path.sep).join("/"));
const idsOf = (rel) => new Set([...fs.readFileSync(path.join(ROOT, rel), "utf8").matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
for (const rel of htmlFiles) {
  if (rel === "assets/tuning-demo.html") continue; // self-contained page, checked by its own tooling
  const html = fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/<!--[\s\S]*?-->/g, "");
  for (const m of html.matchAll(/\s(?:href|src|poster)="([^"]+)"/g)) {
    const url = m[1];
    if (/^https:\/\/prime052i\.github\.io\/azeo-website\//.test(url)) continue; // canonical and Open Graph only
    if (/^(?:[a-z]+:)?\/\//i.test(url) || /^(mailto|tel|data|javascript):/i.test(url)) { fail(`link: ${rel}: external "${url}"`); continue; }
    if (url.startsWith("/")) { fail(`link: ${rel}: absolute path "${url}" (use relative links)`); continue; }
    const [file, anchor] = url.split("#");
    const target = file ? path.posix.normalize(path.posix.join(path.posix.dirname(rel), file)) : rel;
    if (!fs.existsSync(path.join(ROOT, target))) {
      if (missingOperator.includes(target) && ALLOW_PENDING_OPERATOR) continue;
      fail(`link: ${rel}: "${url}" does not exist`); continue;
    }
    if (anchor && target.endsWith(".html") && !idsOf(target).has(anchor)) fail(`link: ${rel}: anchor "#${anchor}" not in ${target}`);
  }
  for (const m of html.matchAll(/<meta property="og:(url|image)" content="([^"]+)"/g)) {
    const local = m[2].replace("https://prime052i.github.io/azeo-website/", "") || "index.html";
    if (!fs.existsSync(path.join(ROOT, local))) fail(`meta: ${rel}: og:${m[1]} points at missing ${local}`);
  }
  if (!/<meta name="description" content="[^"]{50,}">/.test(html)) fail(`meta: ${rel}: no meta description`);
  if (!/property="og:image"/.test(html) || !/property="og:url"/.test(html)) fail(`meta: ${rel}: Open Graph incomplete`);
}
for (const f of [".nojekyll", "robots.txt", "sitemap.xml", "404.html", "assets/favicon.svg", "assets/og-card.png"])
  if (!fs.existsSync(path.join(ROOT, f))) fail(`file missing: ${f}`);

// ---- 5. Browser ---------------------------------------------------------------------------------------------------
(async () => {
  const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
  fs.mkdirSync(SHOTS, { recursive: true });
  const srv = await serve();
  const origin = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch({ channel: "msedge" });
  let views = 0;
  try {
    for (const scheme of SCHEMES) for (const width of WIDTHS) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: "reduce" });
      for (const pageName of PAGES) {
        const page = await ctx.newPage();
        const tag = `${pageName} ${width} ${scheme}`;
        page.on("console", (m) => { if (m.type() === "error") {
          if (ALLOW_PENDING_OPERATOR && missingOperator.length && /404|Failed to load resource/.test(m.text())) return;
          fail(`console: ${tag}: ${m.text()}`); } });
        page.on("pageerror", (e) => fail(`script error: ${tag}: ${e.message}`));
        page.on("request", (r) => {
          const u = r.url();
          if (!u.startsWith(origin + "/") && !u.startsWith("data:") && !u.startsWith("blob:")) fail(`request outside the site: ${tag}: ${u}`);
        });
        page.on("response", (r) => {
          const rel = r.url().slice(origin.length + 1);
          if (r.status() >= 400 && !(ALLOW_PENDING_OPERATOR && missingOperator.includes(rel))) fail(`HTTP ${r.status()}: ${tag}: ${r.url()}`);
        });
        await page.goto(`${origin}/${pageName}`, { waitUntil: "load" });
        if (pageName === "demo.html") {
          await page.locator("iframe.azeo-demo").scrollIntoViewIfNeeded();
          await page.waitForFunction(() => { const f = document.querySelector("iframe.azeo-demo"); return f && /px$/.test(f.style.height); }, null, { timeout: 15000 })
            .catch(() => fail(`demo iframe: ${tag}: never reported its height`));
          const frame = page.frames().find((f) => f.url().endsWith("tuning-demo.html"));
          if (frame) {
            await page.waitForTimeout(800); // let a late height message and the layout settle
            const inner = await frame.evaluate(() => ({ sh: Math.ceil(document.body.getBoundingClientRect().height + parseFloat(getComputedStyle(document.body).marginTop) + parseFloat(getComputedStyle(document.body).marginBottom)), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
            const fh = await page.locator("iframe.azeo-demo").evaluate((f) => f.getBoundingClientRect().height);
            if (Math.abs(inner.sh - fh) > 2) fail(`demo iframe: ${tag}: height ${fh} for a page of ${inner.sh}`);
            if (inner.sw > inner.cw + 1) fail(`demo iframe: ${tag}: inner horizontal overflow ${inner.sw} > ${inner.cw}`);
          } else fail(`demo iframe: ${tag}: frame not loaded`);
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
          wide: [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
            .slice(0, 3).map((e) => e.tagName + "." + e.className) }));
        if (o.sw > o.cw + 1) fail(`overflow: ${tag}: ${o.sw} > ${o.cw} (${o.wide.join(", ")})`);
        const noAlt = await page.evaluate(() => [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).map((i) => i.src));
        if (noAlt.length) fail(`alt: ${tag}: ${noAlt.join(", ")}`);
        const a11y = await page.evaluate(() => ({ main: document.querySelectorAll("main").length, h1: document.querySelectorAll("h1").length,
          nav: !!document.querySelector("header nav"), footer: !!document.querySelector("footer"), lang: document.documentElement.lang,
          current: [...document.querySelectorAll('.site-nav [aria-current="page"]')].map((a) => a.getAttribute("href")),
          videosNoLabel: [...document.querySelectorAll("video")].filter((v) => !v.getAttribute("aria-describedby") || !v.querySelector("track")).length,
          defaultTrack: document.querySelectorAll("track[default]").length }));
        if (a11y.main !== 1 || a11y.h1 !== 1 || !a11y.nav || !a11y.footer || a11y.lang !== "en") fail(`landmarks: ${tag}: ${JSON.stringify(a11y)}`);
        if (pageName !== "404.html" && (a11y.current.length !== 1 || a11y.current[0] !== pageName)) fail(`nav: ${tag}: active item ${a11y.current}`);
        if (a11y.videosNoLabel) fail(`video: ${tag}: a video without description or captions track`);
        if (a11y.defaultTrack) fail(`video: ${tag}: a captions track is on by default (captions are burned in)`);
        // contrast of body text against the page background
        const contrast = await page.evaluate(() => {
          const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
            return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
          const bgOf = (e) => { while (e) { const b = getComputedStyle(e).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; e = e.parentElement; } return "rgb(255,255,255)"; };
          const bad = [];
          for (const e of document.querySelectorAll("main p, main li, main h1, main h2, main h3, footer p, .site-nav a, figcaption")) {
            const r = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            const k = r(lum(getComputedStyle(e).color), lum(bgOf(e)));
            if (k < 4.5) bad.push(`${e.tagName} ${k.toFixed(2)} "${e.textContent.trim().slice(0, 30)}"`);
          }
          return bad.slice(0, 5);
        });
        for (const b of contrast) fail(`contrast: ${tag}: ${b}`);
        await page.screenshot({ path: path.join(SHOTS, `${pageName.replace(".html", "")}-${width}-${scheme}.png`), fullPage: pageName !== "demo.html" });
        views++;
        await page.close();
      }
      await ctx.close();
    }
    // keyboard: the skip link is the first stop and shows a focus ring
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${origin}/index.html`);
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => ({ text: document.activeElement.textContent.trim(), outline: getComputedStyle(document.activeElement).outlineStyle }));
    if (first.text !== "Skip to content" || first.outline === "none") fail(`keyboard: first Tab stop ${JSON.stringify(first)}`);
    await page.keyboard.press("Tab"); await page.keyboard.press("Tab");
    await page.screenshot({ path: path.join(SHOTS, "keyboard-focus.png") });
    // the 404 page served for a missing address
    const r = await page.goto(`${origin}/no-such-page.html`);
    if (r.status() !== 404 || !(await page.title()).startsWith("Page not found")) fail("404: missing page not answered with 404.html");
    await ctx.close();
  } finally {
    await browser.close();
    srv.close();
  }
  for (const n of notes) console.log("note: " + n);
  if (failures.length) {
    console.log(`FAILED: ${failures.length} problem(s) in ${views} page views`);
    for (const f of [...new Set(failures)]) console.log("  " + f);
    process.exit(1);
  }
  console.log(`OK: ${views} page views (${PAGES.length} pages x ${WIDTHS.length} widths x ${SCHEMES.length} schemes), text scan of ${files.length} files, links, anchors and meta; screenshots in ${SHOTS}`);
})().catch((e) => { console.error(e); process.exit(2); });
