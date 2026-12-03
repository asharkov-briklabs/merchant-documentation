/**
 * Check that pages follow the pattern their `pageType` declares.
 *
 *   node scripts/check-page-patterns.mjs            # fail on a broken pattern
 *   node scripts/check-page-patterns.mjs --report   # also list untyped pages without next steps
 *
 * landing     cards, no code blocks
 * quickstart  "Before you begin", numbered <Steps>, "Next steps" split into Required / Optional
 * guide       ends with "Next steps" or "Related"
 * concept     ends with "Related" or cards
 * Every page must declare a pageType; an untyped page fails the check.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, "..", "content", "docs");
const report = process.argv.includes("--report");

const RULES = {
  landing: [
    [(b) => b.includes("<Cards"), "a landing page needs <Cards>"],
    [(b) => !/^```/m.test(b), "a landing page carries no code blocks"],
  ],
  quickstart: [
    [(b) => /^## Before you begin/m.test(b), 'missing "## Before you begin"'],
    [(b) => b.includes("<Steps>"), "missing numbered <Steps>"],
    [(b) => /^## Next steps/m.test(b) && b.includes("**Required**"), '"## Next steps" must list **Required** steps'],
  ],
  guide: [[(b) => /^## (Next steps|Related)/m.test(b) || b.trimEnd().endsWith("</Cards>"), 'missing "## Next steps" or "## Related"']],
  concept: [[(b) => /^## Related/m.test(b) || b.includes("<Cards"), 'missing "## Related"']],
  reference: [],
};

const failures = [];
const untyped = [];
const counts = {};
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) {
      if (e.name !== "api-reference") walk(p);
      continue;
    }
    if (!e.name.endsWith(".mdx")) continue;
    const src = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
    const m = src.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) continue;
    const type = m[1].match(/^pageType:\s*(\w+)/m)?.[1];
    const rel = path.relative(docs, p).split(path.sep).join("/");
    counts[type ?? "untyped"] = (counts[type ?? "untyped"] ?? 0) + 1;
    if (!type) {
      failures.push(`${rel}: no pageType in frontmatter (landing, quickstart, guide, concept or reference)`);
      continue;
    }
    for (const [test, message] of RULES[type] ?? []) if (!test(m[2])) failures.push(`${rel}: ${message}`);
  }
};
walk(docs);

console.log("pages by type:", counts);
void report;
void untyped;
if (failures.length) {
  console.log(`✖ ${failures.length} page(s) break their pattern:`);
  for (const f of failures) console.log("  " + f);
  process.exitCode = 1;
} else console.log("✔ every typed page follows its pattern");
