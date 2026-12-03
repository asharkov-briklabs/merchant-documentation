/**
 * Write public/llms.txt from the content tree: every page with its title and
 * description, grouped by the site's tabs. Each entry links to the HTML page;
 * the same path under /api/md/ returns the raw Markdown.
 *
 *   node scripts/generate-llms-txt.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const docs = path.join(root, "content", "docs");
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://docs.vinr.com";

/** One section per top-level folder, in the order of the header tabs. */
const ORDER = [
  ["get-started", "Get started"],
  ["payments", "Payments"],
  ["operations", "Operations"],
  ["developers", "Developer resources"],
  ["api-reference", "API reference"],
];

function frontmatter(file) {
  const src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  const fm = {};
  if (m) {
    for (const line of m[1].split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"|"$/g, "");
    }
  }
  return fm;
}

function pagesUnder(folder) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".mdx")) {
        const rel = path.relative(docs, p).split(path.sep).join("/").replace(/\.mdx$/, "").replace(/\/index$/, "");
        const fm = frontmatter(p);
        const url = rel.startsWith("api-reference") ? `${SITE}/${rel}` : `${SITE}/docs/${rel}`;
        out.push({ rel, url, title: fm.title ?? rel, description: fm.description ?? "", status: fm.status ?? "verified" });
      }
    }
  };
  walk(path.join(docs, folder));
  return out;
}

let txt = `# VINR Documentation\n\n> Documentation for VINR card and wallet payments: Checkout, payment links, Elements and the Direct API online; terminals and Cloud POS in person; settlement, payouts, disputes and compliance after the payment. Append the same path to ${SITE}/api/md/ to get any page as raw Markdown.\n\n`;
txt += `The API reference is generated from the published OpenAPI documents (${SITE}/openapi/payments.yaml, checkout.yaml, transactions.yaml, in-person.yaml). Entries marked "(confirmed)" describe capabilities VINR offers whose exact field names and limits are still being finalised.\n\nThe full text of every page is at ${SITE}/llms-full.txt. AI coding tools can also search and read these docs through the MCP server at ${SITE}/api/mcp (see ${SITE}/docs/developers/documentation-tools).\n`;

let count = 0;
for (const [folder, label] of ORDER) {
  if (!fs.existsSync(path.join(docs, folder))) continue;
  txt += `\n## ${label}\n\n`;
  for (const p of pagesUnder(folder)) {
    txt += `- [${p.title}](${p.url})${p.description ? `: ${p.description}` : ""}${p.status === "confirmed" ? " (confirmed)" : ""}\n`;
    count++;
  }
}
txt += `\n## Support\n\n- [Support](${SITE}/docs/support): How to reach VINR support and what to include.\n`;

fs.writeFileSync(path.join(root, "public", "llms.txt"), txt, "utf8");
console.log(`wrote public/llms.txt (${count + 1} pages, ${txt.length.toLocaleString()} chars)`);
