import { source } from "@/lib/source";
import { pageToMarkdown } from "@/lib/raw-doc";
import { SITE_URL } from "@/lib/site-url";

/**
 * Keyword search over every docs page, for the MCP server (/api/mcp) and llms-full.txt.
 * Needs no API key: pages are read from disk as Markdown (lib/raw-doc.ts), indexed once
 * per server process, and scored by term frequency with field weights
 * (title 6, description 3, headings 2, body 1).
 *
 * Node.js runtime only.
 */

export interface DocEntry {
  url: string; // absolute, e.g. https://docs.vinr.com/docs/payments/checkout
  path: string; // site path, e.g. /docs/payments/checkout
  title: string;
  description: string;
  section: string; // top-level tab folder, e.g. "payments", "api-reference"
  markdown: string;
}

export interface SearchHit {
  url: string;
  title: string;
  description: string;
  section: string;
  snippet: string;
  score: number;
}

let indexPromise: Promise<DocEntry[]> | null = null;

/** All pages as Markdown, in sidebar-independent path order. Cached per process. */
export function getAllDocs(): Promise<DocEntry[]> {
  if (!indexPromise) {
    indexPromise = Promise.all(
      source.getPages().map(async (page): Promise<DocEntry> => {
        const data = page.data as { title?: string; description?: string };
        // API reference pages live in the docs source but are served at /api-reference.
        const path = page.url.replace(/^\/docs\/api-reference(?=\/|$)/, "/api-reference");
        return {
          url: SITE_URL + path,
          path,
          title: data.title ?? page.url,
          description: data.description ?? "",
          section: page.path.includes("/") ? page.path.split("/")[0] : "home",
          markdown: await pageToMarkdown(page),
        };
      }),
    ).then((docs) => docs.sort((a, b) => a.path.localeCompare(b.path)));
  }
  return indexPromise;
}

const STOP = new Set(
  "a an and are as at be by can do does for from how i in is it my of on or the to what when where which who why with you your".split(" "),
);

function terms(q: string): string[] {
  return (q.toLowerCase().match(/[a-z0-9_\-./{}]+/g) ?? []).filter((t) => t.length > 1 && !STOP.has(t));
}

function count(hay: string, term: string): number {
  let n = 0;
  let i = hay.indexOf(term);
  while (i !== -1) {
    n++;
    i = hay.indexOf(term, i + term.length);
  }
  return n;
}

function snippetFor(md: string, ts: string[]): string {
  const lower = md.toLowerCase();
  let best = -1;
  for (const t of ts) {
    const i = lower.indexOf(t);
    if (i !== -1 && (best === -1 || i < best)) best = i;
  }
  const start = Math.max(0, best === -1 ? 0 : best - 120);
  const text = md.slice(start, start + 320).replace(/\s+/g, " ").trim();
  return (start > 0 ? "…" : "") + text + "…";
}

/** Rank pages for a free-text query. `section` limits results to one tab folder. */
export async function searchDocs(query: string, limit = 8, section?: string): Promise<SearchHit[]> {
  const ts = terms(query);
  if (ts.length === 0) return [];
  const docs = await getAllDocs();
  const hits: SearchHit[] = [];
  for (const d of docs) {
    if (section && d.section !== section) continue;
    const title = d.title.toLowerCase();
    const desc = d.description.toLowerCase();
    const body = d.markdown.toLowerCase();
    const headings = (d.markdown.match(/^#{1,4} .*$/gm) ?? []).join("\n").toLowerCase();
    let score = 0;
    let matched = 0;
    for (const t of ts) {
      const s = 6 * count(title, t) + 3 * count(desc, t) + 2 * count(headings, t) + Math.min(count(body, t), 20);
      if (s > 0) matched++;
      score += s;
    }
    if (score === 0) continue;
    score *= matched / ts.length; // favour pages that match every term
    hits.push({ url: d.url, title: d.title, description: d.description, section: d.section, snippet: snippetFor(d.markdown, ts), score: Math.round(score * 10) / 10 });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, Math.max(1, Math.min(limit, 20)));
}

/** Find a page by absolute URL, site path or slug ("payments/checkout"). */
export async function findDoc(ref: string): Promise<DocEntry | undefined> {
  let p = ref.trim();
  try {
    if (/^https?:\/\//.test(p)) p = new URL(p).pathname;
  } catch {
    /* keep as is */
  }
  p = p.replace(/#.*$/, "").replace(/\/$/, "");
  if (!p.startsWith("/")) p = "/" + p;
  const docs = await getAllDocs();
  return (
    docs.find((d) => d.path === p) ??
    docs.find((d) => d.path === "/docs" + p) ??
    docs.find((d) => d.path === p.replace(/^\/docs\/api-reference/, "/api-reference")) ??
    docs.find((d) => d.path.endsWith(p))
  );
}
