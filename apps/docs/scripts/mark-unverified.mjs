/**
 * Stamp every page under the "extended documentation" folders with
 * `status: unverified` (unless it already declares a status) and point it at
 * the questionnaire section that gates it. Idempotent.
 *
 *   node scripts/mark-unverified.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, "..", "content", "docs");

// folder → questionnaire sections (ids are anchors on /docs/verification/*)
const FOLDERS = {
  "getting-started": ["Q-CORE"],
  guides: ["Q-PAY", "Q-BILL", "Q-ENG"],
  payments: ["Q-PAY"],
  "payments/in-person": ["Q-POS"],
  "payments/omnichannel": ["Q-POS", "Q-PAY"],
  "payments/payment-operations": ["Q-AFTER"],
  "payments/plugins": ["Q-PLUG"],
  "payments/payment-links": ["Q-PAY"],
  billing: ["Q-BILL"],
  engagement: ["Q-ENG"],
  integration: ["Q-INT"],
  operations: ["Q-OPS"],
  platforms: ["Q-PLAT"],
  "industries-and-markets": ["Q-IND"],
  compliance: ["Q-COMP"],
  troubleshooting: ["Q-TRB"],
};

function sectionsFor(rel) {
  const keys = Object.keys(FOLDERS).filter((k) => rel === k || rel.startsWith(k + "/"));
  keys.sort((a, b) => b.length - a.length); // most specific first
  return keys.length ? FOLDERS[keys[0]] : null;
}

let stamped = 0;
let skipped = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!entry.name.endsWith(".mdx")) continue;
    const rel = path.relative(docs, full).split(path.sep).join("/");
    const sections = sectionsFor(path.posix.dirname(rel));
    if (!sections) continue;
    const src = fs.readFileSync(full, "utf8").replace(/\r\n/g, "\n");
    const m = src.match(/^---\n([\s\S]*?)\n---\n/);
    if (!m) {
      console.warn("no frontmatter:", rel);
      continue;
    }
    if (/^status:/m.test(m[1])) {
      skipped++;
      continue;
    }
    const extra = "status: unverified\nquestions: [" + sections.map((s) => JSON.stringify(s)).join(", ") + "]\n";
    const out = "---\n" + m[1] + "\n" + extra + "---\n" + src.slice(m[0].length);
    fs.writeFileSync(full, out, "utf8");
    stamped++;
  }
}
walk(docs);
console.log("stamped " + stamped + " pages as unverified, " + skipped + " already had a status");
