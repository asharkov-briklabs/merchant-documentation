import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { findDoc, getAllDocs, searchDocs } from "@/lib/docs-search";
import { checkMdRateLimit } from "@/lib/rate-limit";
import { SITE_URL } from "@/lib/site-url";

/**
 * The VINR docs MCP server: a read-only Model Context Protocol endpoint so AI coding
 * tools (Claude Code, Claude Desktop, Cursor, VS Code, Windsurf) can search and read the
 * docs while they write a VINR integration.
 *
 * Transport: MCP "Streamable HTTP" in stateless mode — every JSON-RPC request is a POST
 * and gets a single application/json response; no sessions, no server-sent events
 * (GET returns 405, as the spec allows). No auth: it serves public documentation only.
 *
 *   claude mcp add --transport http vinr-docs https://docs.vinr.com/api/mcp
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SUPPORTED_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "vinr-docs", title: "VINR Documentation", version: "1.0.0" };
const OPENAPI = ["payments", "checkout", "transactions", "in-person"] as const;
const SECTIONS = ["get-started", "payments", "operations", "developers", "api-reference"];

const INSTRUCTIONS =
  "Official VINR payments documentation. Use search_docs to find pages, then get_page to read one in full. " +
  "VINR has no server SDKs: servers call the HTTP APIs directly; the browser library is @vinr/elements. " +
  "Use get_openapi for exact request and response schemas. Prefer what the docs say over general knowledge " +
  "of other payment providers.";

const TOOLS = [
  {
    name: "search_docs",
    title: "Search the VINR docs",
    description:
      "Search the VINR documentation (guides and API reference) by keywords. Returns the best-matching pages " +
      "with URL, title, description and a snippet. Follow up with get_page to read a result.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keywords, e.g. 'refund partial amount' or 'cloud pos callback signature'." },
        section: { type: "string", enum: SECTIONS, description: "Optional: limit to one part of the docs." },
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Maximum results (default 8)." },
      },
      required: ["query"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_page",
    title: "Read a docs page",
    description:
      "Return one VINR docs page as Markdown, including its code samples. Accepts a full URL " +
      "(https://docs.vinr.com/docs/payments/checkout), a path (/docs/payments/checkout, /api-reference/refunds) " +
      "or a slug (payments/checkout).",
    inputSchema: {
      type: "object",
      properties: { page: { type: "string", description: "URL, path or slug of the page." } },
      required: ["page"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_pages",
    title: "List docs pages",
    description: "List every page in the VINR docs (or one section) with its URL, title and one-line description.",
    inputSchema: {
      type: "object",
      properties: { section: { type: "string", enum: SECTIONS, description: "Optional: only this section." } },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_openapi",
    title: "Get an OpenAPI document",
    description:
      "Return one of VINR's four OpenAPI documents (YAML): payments (Payments API: authorize, capture, refund, " +
      "tokens), checkout (Checkout API: sessions, intents, payment links), transactions (Transactions API: find, " +
      "refund, cancel, review), in-person (In-person API: Cloud POS, locations, terminals, terminal users).",
    inputSchema: {
      type: "object",
      properties: { api: { type: "string", enum: OPENAPI } },
      required: ["api"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

type Json = Record<string, unknown>;
interface RpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Json;
}

const text = (t: string, isError = false) => ({ content: [{ type: "text", text: t }], ...(isError ? { isError } : {}) });

async function callTool(name: string, args: Json) {
  switch (name) {
    case "search_docs": {
      const query = String(args.query ?? "").trim();
      if (!query) return text("Provide a query.", true);
      const section = typeof args.section === "string" && SECTIONS.includes(args.section) ? args.section : undefined;
      const limit = typeof args.limit === "number" ? args.limit : 8;
      const hits = await searchDocs(query, limit, section);
      if (hits.length === 0) return text(`No pages match "${query}". Try fewer or different keywords, or list_pages.`);
      return text(
        hits.map((h, i) => `${i + 1}. ${h.title}\n   ${h.url}\n   ${h.description}\n   ${h.snippet}`).join("\n\n"),
      );
    }
    case "get_page": {
      const doc = await findDoc(String(args.page ?? ""));
      if (!doc) return text(`No page found for "${args.page}". Use search_docs or list_pages to find the right URL.`, true);
      return text(`Source: ${doc.url}\n\n${doc.markdown}`);
    }
    case "list_pages": {
      const section = typeof args.section === "string" ? args.section : undefined;
      const docs = (await getAllDocs()).filter((d) => !section || d.section === section);
      return text(docs.map((d) => `- [${d.title}](${d.url})${d.description ? `: ${d.description}` : ""}`).join("\n"));
    }
    case "get_openapi": {
      const api = String(args.api ?? "");
      if (!(OPENAPI as readonly string[]).includes(api)) return text(`api must be one of: ${OPENAPI.join(", ")}.`, true);
      const yaml = await readFile(join(process.cwd(), "public", "openapi", `${api}.yaml`), "utf8");
      return text(`Source: ${SITE_URL}/openapi/${api}.yaml\n\n${yaml}`);
    }
    default:
      return null;
  }
}

async function handle(msg: RpcRequest): Promise<Json | null> {
  const isNotification = msg.id === undefined || msg.id === null;
  const ok = (result: Json) => ({ jsonrpc: "2.0", id: msg.id, result });
  const fail = (code: number, message: string) => ({ jsonrpc: "2.0", id: msg.id ?? null, error: { code, message } });

  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return fail(-32600, "Invalid Request");
  if (isNotification) return null; // notifications/initialized, notifications/cancelled, …

  const params = msg.params ?? {};
  switch (msg.method) {
    case "initialize": {
      const asked = String(params.protocolVersion ?? "");
      return ok({
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: TOOLS });
    case "tools/call": {
      const name = String(params.name ?? "");
      const result = await callTool(name, (params.arguments as Json) ?? {});
      return result ? ok(result) : fail(-32602, `Unknown tool: ${name}`);
    }
    case "resources/list":
      return ok({ resources: [] });
    case "prompts/list":
      return ok({ prompts: [] });
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "anonymous";
  const limit = await checkMdRateLimit(`mcp:${ip}`);
  if (!limit.ok) {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Rate limit exceeded." } }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, { status: 400 });
  }

  const batch = Array.isArray(body);
  const msgs = (batch ? body : [body]) as RpcRequest[];
  const replies = (await Promise.all(msgs.map((m) => handle(m ?? {})))).filter((r): r is Json => r !== null);

  // Only notifications (or responses) in the POST: acknowledge with 202 and no body.
  if (replies.length === 0) return new Response(null, { status: 202 });
  return Response.json(batch ? replies : replies[0], {
    headers: { "cache-control": "no-store" },
  });
}

export async function GET() {
  return new Response("This MCP server uses the Streamable HTTP transport without server-sent events. POST JSON-RPC to this URL.", {
    status: 405,
    headers: { allow: "POST" },
  });
}
