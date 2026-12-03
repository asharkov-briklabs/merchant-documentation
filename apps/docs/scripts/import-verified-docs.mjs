/**
 * Import the verified product documentation from a local mirror of
 * docs.vinr.com (Markdown pages + llms.txt index) into content/docs/, keeping
 * the same URL structure, and upgrade the Markdown to the site's MDX
 * components (Tabs for per-language code, Callouts, Cards for next steps).
 *
 *   node scripts/import-verified-docs.mjs <mirror-md-dir> <llms.txt>
 *
 * Every imported page gets `status: verified` and a `source` URL in its
 * frontmatter. Folders that have no landing page of their own get a generated
 * index.mdx listing their children.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { remapDocLinks, remapRel } from "./restructure-links.mjs";

const [, , srcDir, llmsPath] = process.argv;
if (!srcDir || !llmsPath) {
  console.error("usage: import-verified-docs.mjs <mirror-md-dir> <llms.txt>");
  process.exit(1);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
// OUT_DIR lets you import into a scratch folder first and copy over only what you want.
const outRoot = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(root, "content", "docs");
const opMap = JSON.parse(fs.readFileSync(path.join(root, "lib", "api-op-map.json"), "utf8"));
const LAST_UPDATED = "2026-09-25";

/* --------------------------------- index --------------------------------- */

const llms = fs.readFileSync(llmsPath, "utf8");
const sections = [];
let current = null;
for (const line of llms.split("\n")) {
  const h = line.match(/^## (.+)$/);
  if (h) {
    current = { name: h[1].trim(), pages: [] };
    sections.push(current);
    continue;
  }
  const m = line.match(/^- \[(.+?)\]\((https:\/\/docs\.vinr\.com\/[^)]+?)\.md\)(?::\s*(.*))?$/);
  if (m && current) current.pages.push({ title: m[1], url: m[2], description: (m[3] ?? "").trim() });
}

const pages = [];
for (const s of sections) {
  if (s.name === "API reference") continue; // OpenAPI docs are handled by the generator
  for (const p of s.pages) {
    const srcRel = p.url.replace("https://docs.vinr.com/", "").replace(/^docs\/?/, "");
    if (srcRel === "") continue; // root index stays the site's own hub page
    // docs.vinr.com keeps its own structure; ours follows lib/restructure-redirects.json.
    pages.push({ ...p, section: s.name, srcRel, rel: remapRel(srcRel) });
  }
}
const rels = new Set(pages.map((p) => p.rel));
const hasChildren = (rel) => [...rels].some((r) => r.startsWith(rel + "/"));

/* ------------------------------ conversion ------------------------------- */

function mdxEscape(text) {
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  return parts.map((p, i) => (i % 2 === 1 ? p : p.replace(/[{}<]/g, (m) => "\\" + m))).join("");
}

function rewriteLinks(text) {
  return text.replace(/\]\((\/api-reference\/([a-z-]+-api)\/([A-Za-z0-9]+))\)/g, (m, full, api, op) => {
    const target = opMap[`${api}/${op}`];
    if (!target) {
      console.warn(`  ! no mapping for ${full}`);
      return m;
    }
    return `](${target})`;
  });
}

function convertCodeTabs(text) {
  // ##### Label\n\n```lang ... ```  (repeated) → <Tabs>
  const re = /(?:^#{5} (.+)\n+```[a-zA-Z0-9]*\n[\s\S]*?\n```\n*)+/gm;
  return text.replace(re, (block) => {
    const items = [...block.matchAll(/^#{5} (.+)\n+(```[a-zA-Z0-9]*\n[\s\S]*?\n```)/gm)].map((m) => ({
      label: m[1].trim(),
      code: m[2],
    }));
    if (items.length < 2) return block.replace(/^#{5} (.+)\n/gm, "**$1**\n");
    const names = items.map((i) => JSON.stringify(i.label)).join(", ");
    return `<Tabs items={[${names}]}>\n${items
      .map((i) => `<Tab value=${JSON.stringify(i.label)}>\n\n${i.code}\n\n</Tab>`)
      .join("\n")}\n</Tabs>\n\n`;
  });
}

function convertCallouts(text) {
  // Any blockquote not already consumed as the description.
  return text.replace(/(?:^> ?.*(?:\n|$))+/gm, (block) => {
    const inner = block
      .split("\n")
      .map((l) => l.replace(/^> ?/, ""))
      .join("\n")
      .trim();
    if (!inner) return block;
    const warn = /not available yet|never|must not|don't|do not|warning|careful/i.test(inner);
    return `<Callout type="${warn ? "warn" : "info"}">\n${inner}\n</Callout>\n\n`;
  });
}

function convertNextSteps(text) {
  // Under "## Next steps" / "## Related", lines of "[Title](href) — desc" become Cards.
  // A description that wraps onto indented continuation lines is joined first, so the
  // whole sentence lands inside its card instead of spilling out after </Cards>.
  text = text.replace(/(^## (?:Next steps|Related)\n\n)([\s\S]*?)(?=\n## |$)/gm, (m, heading, section) =>
    heading + section.replace(/\n[ \t]+(?=\S)(?![-*] )/g, " "),
  );
  return text.replace(/(^## (?:Next steps|Related)\n\n)((?:(?:- )?\[[^\]]+\]\([^)]+\)(?: —[^\n]*)?\n+)+)/gm, (m, heading, body) => {
    const cards = [...body.matchAll(/^(?:- )?\[([^\]]+)\]\(([^)]+)\)(?: — ([^\n]*))?/gm)].map(
      ([, title, href, desc]) => `<Card title=${JSON.stringify(title)} href=${JSON.stringify(href)}>${desc ? desc.trim() : ""}</Card>`,
    );
    return `${heading}<Cards>\n${cards.join("\n")}\n</Cards>\n\n`;
  });
}

function convertTaskLists(text) {
  // "- [ ] item" → "- item" (checkboxes are noisy in docs and not interactive)
  return text.replace(/^(\s*)- \[ \] /gm, "$1- ");
}

function convert(md, page) {
  let body = md.replace(/\r\n/g, "\n");
  body = body.replace(/^# .+\n+/, "");
  body = body.replace(/^> .+\n(?:> .*\n)*\n?/, (m) => (m.includes(page.description.slice(0, 20)) ? "" : m));
  body = remapDocLinks(rewriteLinks(body));
  body = mdxEscape(body);
  body = convertCodeTabs(body);
  body = convertNextSteps(body);
  body = convertCallouts(body);
  body = convertTaskLists(body);
  body = body.replace(/\n{3,}/g, "\n\n").trim() + "\n";
  const fm = [
    "---",
    `title: ${JSON.stringify(page.title)}`,
    `description: ${JSON.stringify(page.description)}`,
    `pageType: guide`,
    `status: verified`,
    `source: ${JSON.stringify(page.url)}`,
    `lastUpdated: "${LAST_UPDATED}"`,
    `priority: "P0"`,
    "---",
    "",
  ].join("\n");
  return fm + "\n" + body;
}

/* --------------------------------- write --------------------------------- */

const folderPages = new Map(); // folder rel → ordered list of child slugs
function addToFolder(folder, slug) {
  if (!folderPages.has(folder)) folderPages.set(folder, []);
  const list = folderPages.get(folder);
  if (!list.includes(slug)) list.push(slug);
}

let written = 0;
for (const page of pages) {
  const srcFile = path.join(srcDir, "docs__" + page.srcRel.replace(/\//g, "__") + ".md");
  if (!fs.existsSync(srcFile)) {
    console.warn(`  ! missing source ${srcFile}`);
    continue;
  }
  const md = fs.readFileSync(srcFile, "utf8");
  const target = hasChildren(page.rel) ? path.join(outRoot, page.rel, "index.mdx") : path.join(outRoot, page.rel + ".mdx");
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, convert(md, page), "utf8");
  written++;
  const parts = page.rel.split("/");
  const slug = parts.pop();
  const folder = parts.join("/");
  if (hasChildren(page.rel)) {
    addToFolder(page.rel, "index");
    addToFolder(folder, slug);
  } else {
    addToFolder(folder, slug);
  }
}

// Folders that exist (as parents) but have no landing page: generate one.
const allFolders = new Set();
for (const p of pages) {
  const parts = p.rel.split("/");
  for (let i = 1; i < parts.length; i++) allFolders.add(parts.slice(0, i).join("/"));
}
// Keyed by the folder's path in OUR structure (see lib/restructure-redirects.json).
const FOLDER_META = {
  "get-started": { title: "Get started", description: "Create an account, learn how VINR works, pick an integration and take your first payment." },
  "payments/online": { title: "Online payments", description: "Accept cards and wallets online with Checkout, Elements or the Direct API." },
  "payments/payment-methods": { title: "Payment methods", description: "Cards, Google Pay, Apple Pay and Click to Pay." },
  "payments/checkout": { title: "Checkout", description: "" },
  "payments/payment-links": { title: "Payment links", description: "" },
  "payments/elements": { title: "Elements", description: "" },
  "payments/direct-api": { title: "Direct API", description: "" },
  "payments/3d-secure": { title: "3-D Secure", description: "" },
  "payments/in-person": { title: "In-person payments", description: "Terminals, Cloud POS and the local integration." },
  "payments/in-person/cloud-pos": { title: "Cloud POS", description: "" },
  "payments/in-person/setup": { title: "Set up terminals", description: "Locations, terminals, activation, settings and users." },
  "payments/scenarios": { title: "Payment scenarios", description: "Authorize now and capture later, adjust, save a card, recurring and merchant-initiated charges, verify a card." },
  "payments/operations": { title: "Payment operations", description: "Find a payment, cancel or reverse it, and refund it." },
  "developers/response-codes": { title: "Response codes", description: "" },
  "get-started/go-live": { title: "Go live", description: "The checklist and security guidance before you switch to your live key." },
};
for (const folder of allFolders) {
  const indexPath = path.join(outRoot, folder, "index.mdx");
  if (fs.existsSync(indexPath)) continue;
  const meta = FOLDER_META[folder] ?? { title: folder.split("/").pop().replace(/-/g, " "), description: "" };
  const children = pages.filter((p) => path.posix.dirname(p.rel) === folder);
  const cards = children
    .map((c) => `<Card title=${JSON.stringify(c.title)} href=${JSON.stringify("/docs/" + c.rel)}>${c.description}</Card>`)
    .join("\n");
  const body = `---\ntitle: ${JSON.stringify(meta.title)}\ndescription: ${JSON.stringify(meta.description)}\nstatus: verified\nlastUpdated: "${LAST_UPDATED}"\npriority: "P0"\n---\n\n${meta.description}\n\n<Cards>\n${cards}\n</Cards>\n`;
  fs.mkdirSync(path.dirname(indexPath), { recursive: true });
  fs.writeFileSync(indexPath, body, "utf8");
  addToFolder(folder, "index");
  written++;
}

// meta.json per folder, in llms.txt order with index first.
for (const [folder, slugs] of folderPages) {
  if (!folder) continue;
  // A folder whose landing page is one of the imported pages (hosted-checkout/index.mdx)
  // becomes clickable itself in fumadocs, so "index" is not listed again as a child.
  // A folder with an index.mdx is itself the link to that page in fumadocs, so
  // "index" is never listed as a child (it would appear twice).
  const ordered = slugs.filter((s) => s !== "index");
  const metaPath = path.join(outRoot, folder, "meta.json");
  const title = FOLDER_META[folder]?.title ?? pages.find((p) => p.rel === folder)?.title ?? folder.split("/").pop();
  const existing = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};
  // Keep a curated sidebar order when one exists; append only pages it does not list yet.
  const pagesOut = existing.pages ? [...existing.pages, ...ordered.filter((x) => !existing.pages.includes(x))] : ordered;
  fs.writeFileSync(metaPath, JSON.stringify({ ...existing, title: existing.title ?? title, pages: pagesOut }, null, 2) + "\n", "utf8");
}

console.log(`imported ${written} pages into ${outRoot}`);
console.log("top-level folders:", [...folderPages.keys()].filter((f) => f && !f.includes("/")).join(", "));
