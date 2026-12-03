/**
 * Find (and optionally fix) internal /docs and /api-reference links inside the
 * MDX content that point at pages which no longer exist — Markdown links and
 * JSX href attributes alike.
 *
 *   node scripts/check-content-links.mjs          # report
 *   node scripts/check-content-links.mjs --fix    # rewrite using REDIRECTS, report the rest
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, "..", "content", "docs");
const fix = process.argv.includes("--fix");

/** Old URL → current URL, written by scripts/apply-restructure.py. */
const RESTRUCTURE = JSON.parse(fs.readFileSync(path.resolve(here, "..", "lib", "restructure-redirects.json"), "utf8"));
/** old path (without /docs prefix) or prefix → replacement URL. Longest prefix wins. */
const REDIRECTS = Object.fromEntries(
  Object.entries(RESTRUCTURE)
    .filter(([from]) => from.startsWith("/docs/"))
    .map(([from, to]) => [from.slice(6), to]),
);

const existing = new Set();
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".mdx")) {
      const rel = path.relative(docs, p).split(path.sep).join("/").replace(/\.mdx$/, "");
      existing.add(rel);
      if (rel.endsWith("/index")) existing.add(rel.slice(0, -6));
    }
  }
};
walk(docs);
existing.add("index");

function resolveTarget(url) {
  // returns null when fine, replacement string when fixable, false when dangling
  const clean = url.split("#")[0].split("?")[0];
  let rel;
  if (clean.startsWith("/docs/")) rel = clean.slice(6);
  else if (clean === "/docs") return null;
  else if (clean.startsWith("/api-reference")) rel = "api-reference" + clean.slice("/api-reference".length);
  else return null;
  rel = rel.replace(/\/$/, "");
  if (rel === "api-reference") rel = "api-reference/index";
  if (existing.has(rel)) return null;
  const keys = Object.keys(REDIRECTS).filter((k) => rel === k || rel.startsWith(k + "/")).sort((a, b) => b.length - a.length);
  if (keys.length) return REDIRECTS[keys[0]];
  return false;
}

let dangling = [];
let fixed = 0;
const walk2 = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { walk2(p); continue; }
    if (!e.name.endsWith(".mdx")) continue;
    let src = fs.readFileSync(p, "utf8");
    const before = src;
    const rel = path.relative(docs, p);
    const sub = (m, url, wrap) => {
      const r = resolveTarget(url);
      if (r === null) return m;
      if (r === false) { dangling.push(`${rel}: ${url}`); return m; }
      fixed++;
      return wrap(r);
    };
    src = src.replace(/\]\(((?:\/docs|\/api-reference)[^)\s]*)\)/g, (m, url) => sub(m, url, (r) => `](${r})`));
    src = src.replace(/href="((?:\/docs|\/api-reference)[^"]*)"/g, (m, url) => sub(m, url, (r) => `href="${r}"`));
    if (fix && src !== before) fs.writeFileSync(p, src, "utf8");
  }
};
walk2(docs);
if (fix) console.log(`fixed ${fixed} links via redirects`);
if (dangling.length) {
  console.log(`${dangling.length} dangling links:`);
  for (const d of [...new Set(dangling)].slice(0, 80)) console.log("  " + d);
  process.exitCode = fix ? 0 : 1;
} else console.log("no dangling content links");
