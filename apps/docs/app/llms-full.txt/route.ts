import { getAllDocs } from "@/lib/docs-search";
import { SITE_URL } from "@/lib/site-url";

/**
 * /llms-full.txt — every docs page as Markdown in one file, for AI tools that read a whole
 * documentation set at once (the companion of /llms.txt, which only indexes the pages).
 * Generated at build time from the same Markdown as "View as Markdown".
 */
export const runtime = "nodejs";
export const dynamic = "force-static";

const ORDER = ["home", "get-started", "payments", "operations", "developers", "support.mdx", "api-reference"];

export async function GET() {
  const docs = await getAllDocs();
  const rank = (s: string) => {
    const i = ORDER.indexOf(s);
    return i === -1 ? ORDER.length : i;
  };
  const sorted = [...docs].sort((a, b) => rank(a.section) - rank(b.section) || a.path.localeCompare(b.path));
  const head =
    `# VINR Documentation — full text\n\n` +
    `> Every page of ${SITE_URL} as Markdown, ${sorted.length} pages. Index: ${SITE_URL}/llms.txt. ` +
    `MCP server: ${SITE_URL}/api/mcp. OpenAPI: ${SITE_URL}/openapi/{payments,checkout,transactions,in-person}.yaml\n\n`;
  const body = sorted.map((d) => `---\n\nSource: ${d.url}\n\n${d.markdown.trim()}\n`).join("\n");
  return new Response(head + body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
