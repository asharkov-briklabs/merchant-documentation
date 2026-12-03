/**
 * Apply the public naming rules (questionnaire Q-GEN-01, 2026-10-09) to every
 * MDX page under content/docs:
 *
 *   - "Vinr" in running text → "VINR" (lowercase stays in URLs, packages, code
 *     identifiers such as VinrSDK — the word-boundary regex never touches those)
 *   - "Barracuda" → "the VINR Dashboard" (internal name never appears publicly)
 *   - "Brik" in prose → "VINR", except the header names Brik-Trace-Id and
 *     X-Brik-Signature and the legal entity "Brik Payment Services EOOD"
 *
 * Idempotent. The API-reference generator applies the same rules to spec text,
 * so regenerated pages stay consistent.
 *
 *   node scripts/brand-normalize.mjs [dir]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] ?? path.join(here, "..", "content", "docs"));

export function brand(text) {
  return String(text)
    .replace(/\bVinr\b/g, "VINR")
    .replace(/\bin Barracuda\b/g, "in the VINR Dashboard")
    .replace(/\bIn Barracuda\b/g, "In the VINR Dashboard")
    .replace(/\bBarracuda (user|users|login|account)\b/g, "Dashboard $1")
    .replace(/\bBarracuda itself\b/g, "the Dashboard itself")
    .replace(/\bBarracuda\b/g, "the VINR Dashboard")
    .replace(/\bthe the VINR Dashboard\b/g, "the VINR Dashboard")
    .replace(/\bBrik back office\b/g, "VINR Dashboard")
    .replace(/\bBrik\b(?!-Trace-Id|-Signature| Payment Services)/g, "VINR")
    .replace(/\bVINR's own Apple Pay merchant identity\b/g, "VINR's own Apple Pay merchant identity");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let changed = 0;
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".mdx")) {
        const src = fs.readFileSync(p, "utf8");
        const out = brand(src);
        if (out !== src) {
          fs.writeFileSync(p, out, "utf8");
          changed++;
        }
      }
    }
  };
  walk(root);
  console.log(`brand-normalize: updated ${changed} files under ${root}`);
}
