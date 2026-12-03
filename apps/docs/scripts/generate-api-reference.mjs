/**
 * Generate the Stripe-style API reference (content/docs/api-reference/*.mdx)
 * from the real VINR OpenAPI documents in apps/docs/openapi/.
 *
 *   node scripts/generate-api-reference.mjs
 *
 * The page plan lives in scripts/api-reference.config.mjs. Hand-written pages
 * named in HANDWRITTEN are left untouched; everything else under
 * content/docs/api-reference/ that this script does not produce is removed so
 * the sidebar can never point at a stale page.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { APIS, HANDWRITTEN, SITE } from "./api-reference.config.mjs";
import { brand } from "./brand-normalize.mjs";
import { remapDocLinks } from "./restructure-links.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const specDir = path.join(root, "openapi");
const outDir = path.join(root, "content", "docs", "api-reference");

const EXAMPLE_IDS = {
  transactionRef: "018f1e2b-8b3a-7c3e-9c2a-1f2b3c4d5e6f",
  txRef: "0198f2c1-7a10-7bb2-9e01-3d5c4a9f1122",
  id: "018f1e2b-8b3a-7c3e-9c2a-1f2b3c4d5e6f",
  tokenValue: "dx5jaAk333Akom",
  accountId: "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b4",
  locationId: "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b3",
  terminalId: "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b5",
};

/* ----------------------------------------------------------------------------
 * Spec helpers
 * ------------------------------------------------------------------------- */

function loadSpec(file) {
  return yaml.load(fs.readFileSync(path.join(specDir, file), "utf8"));
}

function getByPointer(spec, pointer) {
  // "#/components/schemas/Foo" or dotted "paths./a/b.post.responses.200..."
  if (pointer.startsWith("#/")) {
    return pointer
      .slice(2)
      .split("/")
      .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce((o, k) => (o == null ? undefined : o[k]), spec);
  }
  // dotted path where path keys may contain dots? our pointers only have one
  // path-like segment (the URL) which may contain '/' and '{}' but no '.'.
  return pointer.split(".").reduce((o, k) => (o == null ? undefined : o[k]), spec);
}

function resolve(spec, schema, depth = 0) {
  if (!schema || typeof schema !== "object") return schema;
  if (schema.$ref) {
    const target = getByPointer(spec, schema.$ref);
    if (!target) {
      console.warn("  ! unresolved $ref", schema.$ref);
      return { type: "object", description: "" };
    }
    const { $ref, ...overrides } = schema;
    const resolved = resolve(spec, target, depth + 1);
    return { ...resolved, ...overrides, __name: refName(schema.$ref) };
  }
  if (schema.allOf) {
    const merged = { type: "object", properties: {}, required: [] };
    for (const part of schema.allOf) {
      const r = resolve(spec, part, depth + 1);
      Object.assign(merged.properties, r.properties ?? {});
      merged.required.push(...(r.required ?? []));
      if (r.description && !merged.description) merged.description = r.description;
    }
    const { allOf, ...rest } = schema;
    return { ...merged, ...rest, properties: { ...merged.properties, ...(rest.properties ?? {}) } };
  }
  return schema;
}

function refName(ref) {
  return ref.split("/").pop();
}

/* ----------------------------------------------------------------------------
 * MDX text safety
 * ------------------------------------------------------------------------- */

/** Escape MDX-significant characters in prose, leaving code spans/fences alone. */
function mdx(text) {
  if (!text) return "";
  // Public naming rules (Q-GEN-01) applied to spec prose before escaping, and
  // the specs' own section links (/api-reference/<api>-api) pointed at the
  // resource pages that replaced them.
  const linked = remapDocLinks(brand(text))
    .replace(/\(\/api-reference\/payments-api\)/g, "(/api-reference/authorizations)")
    .replace(/\(\/api-reference\/checkout-api\)/g, "(/api-reference/sessions)")
    .replace(/\(\/api-reference\/transactions-api\)/g, "(/api-reference/transactions)")
    .replace(/\(\/api-reference\/in-person-api\)/g, "(/api-reference/pos-transactions)");
  const parts = linked.split(/(```[\s\S]*?```|`[^`\n]*`)/g);
  return parts
    .map((p, i) => (i % 2 === 1 ? p : p.replace(/[{}<]/g, (m) => "\\" + m)))
    .join("")
    .trim();
}

function attr(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, "&quot;");
}

/** Escape a string for use inside a JS template literal in MDX props. */
function tpl(code) {
  return code.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
}

function slugify(s) {
  return s
    .toLowerCase()
    // Drop apostrophes the way Fumadocs' heading slugger does ("location's" → "locations").
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ----------------------------------------------------------------------------
 * Type labels
 * ------------------------------------------------------------------------- */

function typeLabel(spec, schema) {
  const s = resolve(spec, schema);
  if (!s) return "any";
  let t = s.type;
  let nullable = false;
  if (Array.isArray(t)) {
    nullable = t.includes("null");
    t = t.find((x) => x !== "null") ?? "any";
  }
  if (s.oneOf && !t) {
    const variants = s.oneOf.map((v) => resolve(spec, v));
    const allNull = variants.filter((v) => v.type === "null");
    const real = variants.filter((v) => v.type !== "null");
    if (real.length === 1) return typeLabel(spec, real[0]) + (allNull.length ? " | null" : "");
    return "one of";
  }
  if (s.enum) return "enum" + (nullable ? " | null" : "");
  if (t === "array") {
    const inner = s.items ? typeLabel(spec, s.items) : "any";
    return `array of ${inner}` + (nullable ? " | null" : "");
  }
  if (t === "string" && s.format) {
    const f = { uuid: "UUID", "date-time": "timestamp", date: "date", uri: "URL", email: "email", byte: "base64" }[s.format] ?? s.format;
    return `string (${f})` + (nullable ? " | null" : "");
  }
  if (!t && s.properties) t = "object";
  if (!t && s.additionalProperties) t = "object";
  return (t ?? "any") + (nullable ? " | null" : "");
}

/* ----------------------------------------------------------------------------
 * Attributes rendering
 * ------------------------------------------------------------------------- */

function enumLine(spec, s) {
  const r = resolve(spec, s);
  const values = r.enum ?? (Array.isArray(r.type) ? null : null);
  if (!values) return "";
  const vals = values.filter((v) => v !== null).map((v) => "`" + String(v) + "`").join(", ");
  return `\n\nPossible values: ${vals}.`;
}

function renderProperty(spec, name, schema, required, seen, depth) {
  const r = resolve(spec, schema);
  const type = typeLabel(spec, r);
  let desc = r.description ?? "";
  // oneOf-with-required-variants documents itself in the description already.
  if (r.default !== undefined && r.default !== null && typeof r.default !== "object") {
    desc += `\n\nDefault: \`${String(r.default)}\`.`;
  }
  desc += enumLine(spec, r);
  if (r.readOnly) desc += "\n\nRead-only: returned on responses, ignored on requests.";

  let children = "";
  const nested = nestedSchemas(spec, r);
  const nameKey = r.__name ?? null;
  const expandable = nested.length > 0 && depth < 4 && !(nameKey && seen.has(nameKey));
  if (expandable) {
    const nextSeen = new Set(seen);
    if (nameKey) nextSeen.add(nameKey);
    children = nested
      .map(({ label, schema: ns }) => {
        const body = renderSchemaAttributes(spec, ns, nextSeen, depth + 1);
        if (!body) return "";
        return label ? `\n**${mdx(label)}**\n\n${body}\n` : `\n${body}\n`;
      })
      .join("");
  }

  const flags = [required ? " required" : "", children ? " expandable" : "", r.deprecated ? " deprecated" : ""].join("");
  return `<Attribute name="${attr(name)}" type="${attr(type)}"${flags}>\n\n${mdx(desc)}\n${children}\n</Attribute>`;
}

/** The object schemas a property expands into (object itself, array items, or oneOf variants). */
function nestedSchemas(spec, r) {
  const out = [];
  const push = (label, s) => {
    const rs = resolve(spec, s);
    if (rs && (rs.properties || rs.oneOf)) out.push({ label, schema: rs });
  };
  if (r.properties) out.push({ label: null, schema: r });
  else if (r.type === "array" && r.items) push(null, r.items);
  else if (r.oneOf) {
    for (const v of r.oneOf) {
      const rv = resolve(spec, v);
      if (rv.type === "null") continue;
      if (rv.properties) out.push({ label: rv.__name ?? null, schema: rv });
      else if (rv.required && !rv.properties) continue;
    }
  }
  return out;
}

function renderSchemaAttributes(spec, schema, seen = new Set(), depth = 0) {
  const r = resolve(spec, schema);
  if (!r) return "";
  if (r.oneOf && !r.properties) {
    const variants = r.oneOf.map((v) => resolve(spec, v)).filter((v) => v.type !== "null" && v.properties);
    if (!variants.length) return "";
    return variants
      .map((v) => `**${mdx(v.__name ?? "Variant")}** — ${mdx(v.description ?? "")}\n\n${renderSchemaAttributes(spec, v, seen, depth)}`)
      .join("\n\n");
  }
  const props = r.properties ?? {};
  const required = new Set(r.required ?? []);
  const rows = Object.entries(props).map(([name, s]) => renderProperty(spec, name, s, required.has(name), seen, depth));
  if (r.additionalProperties && !rows.length) {
    const ap = r.additionalProperties === true ? { type: "any" } : r.additionalProperties;
    rows.push(renderProperty(spec, "{key}", ap, false, seen, depth));
  }
  if (!rows.length) return "";
  return `<Attributes>\n${rows.join("\n")}\n</Attributes>`;
}

/* ----------------------------------------------------------------------------
 * Example synthesis
 * ------------------------------------------------------------------------- */

function exampleFor(spec, schema, seen = new Set(), depth = 0) {
  const r = resolve(spec, schema);
  if (!r) return null;
  if (r.example !== undefined) return r.example;
  if (r.examples?.length) return r.examples[0];
  if (r.default !== undefined && typeof r.default !== "object") return r.default;
  if (r.enum) return r.enum.find((v) => v !== null) ?? null;
  let t = Array.isArray(r.type) ? r.type.find((x) => x !== "null") : r.type;
  if (r.oneOf && !t) {
    const v = r.oneOf.map((x) => resolve(spec, x)).find((x) => x.type !== "null");
    return v ? exampleFor(spec, v, seen, depth) : null;
  }
  if (r.properties) t = "object";
  const name = r.__name;
  if (t === "object") {
    if (depth > 5 || (name && seen.has(name))) return {};
    const next = new Set(seen);
    if (name) next.add(name);
    const o = {};
    for (const [k, v] of Object.entries(r.properties ?? {})) {
      const rv = resolve(spec, v);
      if (rv.readOnly && depth === 0 && false) continue;
      const ex = exampleFor(spec, rv, next, depth + 1);
      if (ex !== null && ex !== undefined) o[k] = ex;
    }
    return o;
  }
  if (t === "array") return r.items ? [exampleFor(spec, r.items, seen, depth + 1)].filter((x) => x != null) : [];
  if (t === "integer" || t === "number") return r.minimum != null ? Math.max(r.minimum, 1) : 1;
  if (t === "boolean") return true;
  if (t === "string") {
    const f = r.format;
    if (f === "uuid") return EXAMPLE_IDS.id;
    if (f === "date-time") return "2026-09-24T10:15:30";
    if (f === "date") return "2026-09-24";
    if (f === "uri") return "https://shop.example.com/return";
    if (f === "email") return "customer@example.com";
    return "string";
  }
  return null;
}

/* ----------------------------------------------------------------------------
 * Code samples (no SDK — plain HTTP in six languages)
 * ------------------------------------------------------------------------- */

function fillPath(p) {
  return p.replace(/\{(\w+)\}/g, (_, k) => EXAMPLE_IDS[k] ?? EXAMPLE_IDS.id);
}

function indent(s, n) {
  const pad = " ".repeat(n);
  return s
    .split("\n")
    .map((l, i) => (i === 0 ? l : pad + l))
    .join("\n");
}

function toPhp(v, lvl = 0) {
  const pad = "  ".repeat(lvl + 1);
  const end = "  ".repeat(lvl);
  if (Array.isArray(v)) return `[\n${v.map((x) => pad + toPhp(x, lvl + 1)).join(",\n")}\n${end}]`;
  if (v && typeof v === "object")
    return `[\n${Object.entries(v)
      .map(([k, x]) => `${pad}'${k}' => ${toPhp(x, lvl + 1)}`)
      .join(",\n")}\n${end}]`;
  if (typeof v === "string") return `'${v.replace(/'/g, "\\'")}'`;
  if (v === null) return "null";
  return String(v);
}

function toRuby(v, lvl = 0) {
  const pad = "  ".repeat(lvl + 1);
  const end = "  ".repeat(lvl);
  if (Array.isArray(v)) return `[\n${v.map((x) => pad + toRuby(x, lvl + 1)).join(",\n")}\n${end}]`;
  if (v && typeof v === "object")
    return `{\n${Object.entries(v)
      .map(([k, x]) => `${pad}${k}: ${toRuby(x, lvl + 1)}`)
      .join(",\n")}\n${end}}`;
  if (typeof v === "string") return `'${v.replace(/'/g, "\\'")}'`;
  if (v === null) return "nil";
  return String(v);
}

function toPython(v, lvl = 0) {
  const pad = "    ".repeat(lvl + 1);
  const end = "    ".repeat(lvl);
  if (Array.isArray(v)) return `[\n${v.map((x) => pad + toPython(x, lvl + 1)).join(",\n")},\n${end}]`;
  if (v && typeof v === "object")
    return `{\n${Object.entries(v)
      .map(([k, x]) => `${pad}"${k}": ${toPython(x, lvl + 1)}`)
      .join(",\n")},\n${end}}`;
  if (typeof v === "string") return JSON.stringify(v);
  if (v === null) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  return String(v);
}

function toJs(v) {
  return JSON.stringify(v, null, 2).replace(/"([A-Za-z_][A-Za-z0-9_]*)":/g, "$1:").replace(/"/g, "'");
}

function samples({ baseUrl, method, urlPath, query, body, bodyIsText, auth }) {
  const qs = query && Object.keys(query).length ? "?" + new URLSearchParams(query).toString() : "";
  const url = `${baseUrl}${fillPath(urlPath)}${qs}`;
  const M = method.toUpperCase();
  const hasBody = body !== undefined && body !== null;
  const keyEnv = SITE.keyEnv;
  const json = hasBody && !bodyIsText ? JSON.stringify(body, null, 2) : null;
  const ct = bodyIsText ? "text/plain" : "application/json";

  // cURL
  let curl = `curl -X ${M} "${url}"`;
  if (auth) curl += ` \\\n  -H "X-Api-Key: $${keyEnv}"`;
  if (hasBody) {
    curl += ` \\\n  -H "Content-Type: ${ct}"`;
    curl += bodyIsText ? ` \\\n  --data '${body}'` : ` \\\n  -d '${indent(json, 2)}'`;
  }

  // Node (fetch)
  const nodeHeaders = [];
  if (auth) nodeHeaders.push(`'X-Api-Key': process.env.${keyEnv}`);
  if (hasBody) nodeHeaders.push(`'Content-Type': '${ct}'`);
  let node = `const response = await fetch('${url}', {\n  method: '${M}',`;
  if (nodeHeaders.length) node += `\n  headers: {\n    ${nodeHeaders.join(",\n    ")},\n  },`;
  if (hasBody) node += bodyIsText ? `\n  body: ${JSON.stringify(body)},` : `\n  body: JSON.stringify(${indent(toJs(body), 2)}),`;
  node += `\n});\nconst result = await response.json();`;
  if (bodyIsText) node = node.replace("await response.json()", "await response.text()");

  // Python (requests)
  let py = `import os\nimport requests\n\nresponse = requests.${method.toLowerCase()}(\n    "${url}",`;
  const pyHeaders = [];
  if (auth) pyHeaders.push(`"X-Api-Key": os.environ["${keyEnv}"]`);
  if (bodyIsText) pyHeaders.push(`"Content-Type": "text/plain"`);
  if (pyHeaders.length) py += `\n    headers={${pyHeaders.join(", ")}},`;
  if (hasBody) py += bodyIsText ? `\n    data=${JSON.stringify(body)},` : `\n    json=${indent(toPython(body), 4)},`;
  py += `\n)\nresult = response.json()`;
  if (bodyIsText) py = py.replace("response.json()", "response.text");

  // Java (java.net.http, Java 11+)
  const javaBody = hasBody ? (bodyIsText ? JSON.stringify(body) : `"""\n${indent(json, 4)}\n    """`) : null;
  const javaMethod =
    M === "GET" ? ".GET()" : M === "DELETE" ? ".DELETE()" : M === "POST" ? `.POST(HttpRequest.BodyPublishers.ofString(${javaBody ?? '""'}))` : `.method("${M}", HttpRequest.BodyPublishers.ofString(${javaBody ?? '""'}))`;
  let java = `HttpClient client = HttpClient.newHttpClient();\nHttpRequest request = HttpRequest.newBuilder()\n    .uri(URI.create("${url}"))`;
  if (auth) java += `\n    .header("X-Api-Key", System.getenv("${keyEnv}"))`;
  if (hasBody) java += `\n    .header("Content-Type", "${ct}")`;
  java += `\n    ${javaMethod}\n    .build();\nHttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());\nString result = response.body();`;

  // .NET (HttpClient, C# 11 raw string literals)
  const httpMethod = { GET: "HttpMethod.Get", POST: "HttpMethod.Post", PUT: "HttpMethod.Put", PATCH: "HttpMethod.Patch", DELETE: "HttpMethod.Delete" }[M] ?? "HttpMethod.Post";
  let dotnet = `using var client = new HttpClient();`;
  if (auth) dotnet += `\nclient.DefaultRequestHeaders.Add("X-Api-Key", Environment.GetEnvironmentVariable("${keyEnv}"));`;
  dotnet += `\nvar request = new HttpRequestMessage(${httpMethod}, "${url}")`;
  if (hasBody) {
    const content = bodyIsText ? `new StringContent(${JSON.stringify(body)}, Encoding.UTF8, "text/plain")` : `new StringContent("""\n${indent(json, 4)}\n    """, Encoding.UTF8, "application/json")`;
    dotnet += `\n{\n    Content = ${content}\n};`;
  } else dotnet += ";";
  dotnet += `\nvar response = await client.SendAsync(request);\nvar result = await response.Content.ReadAsStringAsync();`;

  // PHP (curl)
  const phpHeaders = [];
  if (auth) phpHeaders.push(`'X-Api-Key: ' . getenv('${keyEnv}')`);
  if (hasBody) phpHeaders.push(`'Content-Type: ${ct}'`);
  let php = `$ch = curl_init('${url}');\ncurl_setopt_array($ch, [\n  CURLOPT_CUSTOMREQUEST => '${M}',`;
  if (phpHeaders.length) php += `\n  CURLOPT_HTTPHEADER => [${phpHeaders.join(", ")}],`;
  if (hasBody) php += bodyIsText ? `\n  CURLOPT_POSTFIELDS => ${JSON.stringify(body)},` : `\n  CURLOPT_POSTFIELDS => json_encode(${indent(toPhp(body), 2)}),`;
  php += `\n  CURLOPT_RETURNTRANSFER => true,\n]);\n$result = ${bodyIsText ? "curl_exec($ch)" : "json_decode(curl_exec($ch), true)"};`;

  return { curl, node, python: py, php, java, dotnet };
}

/* ----------------------------------------------------------------------------
 * Operation rendering
 * ------------------------------------------------------------------------- */

function findOperation(spec, operationId) {
  for (const [p, item] of Object.entries(spec.paths ?? {})) {
    for (const [m, op] of Object.entries(item)) {
      if (op && typeof op === "object" && op.operationId === operationId) {
        const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map((x) => resolve(spec, x));
        return { path: p, method: m, op, params };
      }
    }
  }
  return null;
}

function findWebhook(spec, operationId) {
  for (const [name, item] of Object.entries(spec.webhooks ?? {})) {
    for (const [m, op] of Object.entries(item)) {
      if (op?.operationId === operationId) return { name, method: m, op, params: (op.parameters ?? []).map((x) => resolve(spec, x)) };
    }
  }
  return null;
}

function firstExample(content) {
  if (!content) return undefined;
  const media = content["application/json"] ?? content["text/plain"] ?? Object.values(content)[0];
  if (!media) return undefined;
  if (media.examples) {
    const first = Object.values(media.examples)[0];
    return first?.value;
  }
  if (media.example !== undefined) return media.example;
  return undefined;
}

function responseSummary(spec, code, resp) {
  const r = resolve(spec, resp);
  return { code, description: r.description ?? "", content: r.content };
}

function schemaNames(spec, schema) {
  const r = resolve(spec, schema);
  if (!r) return [];
  if (r.oneOf) return r.oneOf.map((v) => resolve(spec, v)).map((v) => v.__name).filter(Boolean);
  if (r.type === "array" && r.items) return schemaNames(spec, r.items).map((n) => `array of ${n}`);
  return r.__name ? [r.__name] : [];
}

function renderOperation(ctx, { path: urlPath, method, op, params }, apiId, baseUrl, pageSlug) {
  const { spec, objectAnchors } = ctx;
  const title = op.summary ?? op.operationId;
  const id = `${apiId}-${slugify(op.operationId)}`;
  const secured = op.security ? op.security.length > 0 : true;

  let out = `## ${mdx(title)}\n\n`;
  out += `<Endpoint method="${method.toUpperCase()}" path="${attr(urlPath)}" auth={${secured}} />\n\n`;
  const guide = pageSlug ? guideLine(pageSlug, slugify(title)) : "";
  GUIDE_TOTAL++;
  if (guide) GUIDE_COVERED++;
  out += guide;
  out += `${mdx(op.description ?? "")}\n\n`;

  // Parameters
  const pathParams = params.filter((p) => p.in === "path");
  const queryParams = params.filter((p) => p.in === "query");
  const headerParams = params.filter((p) => p.in === "header");
  const bodyContent = op.requestBody ? resolve(spec, op.requestBody).content : null;
  const bodyMedia = bodyContent ? bodyContent["application/json"] ?? bodyContent["text/plain"] : null;
  const bodyIsText = bodyContent && !bodyContent["application/json"] && !!bodyContent["text/plain"];
  const bodySchema = bodyMedia?.schema ? resolve(spec, bodyMedia.schema) : null;

  out += `### Parameters\n\n`;
  const sections = [];
  const paramRows = (list) =>
    list.map((p) => renderProperty(spec, p.name, { ...(p.schema ?? {}), description: p.description ?? resolve(spec, p.schema ?? {}).description }, !!p.required, new Set(), 0)).join("\n");
  if (pathParams.length) sections.push(`**Path parameters**\n\n<Attributes>\n${paramRows(pathParams)}\n</Attributes>`);
  if (queryParams.length) sections.push(`**Query parameters**\n\n<Attributes>\n${paramRows(queryParams)}\n</Attributes>`);
  if (headerParams.length) sections.push(`**Headers**\n\n<Attributes>\n${paramRows(headerParams)}\n</Attributes>`);
  if (bodySchema) {
    const bodyIntro = bodySchema.description ? mdx(bodySchema.description) + "\n\n" : "";
    const bodyAttrs = bodyIsText
      ? ""
      : renderSchemaAttributes(spec, bodySchema, new Set(bodySchema.__name ? [bodySchema.__name] : []), 0);
    const req = resolve(spec, op.requestBody).required ? "" : " (optional)";
    sections.push(`**Request body**${req}${bodyIsText ? " — `text/plain`" : ""}\n\n${bodyIntro}${bodyAttrs}`);
  }
  out += sections.length ? sections.join("\n\n") + "\n\n" : "No parameters.\n\n";

  // Returns
  out += `### Returns\n\n`;
  const responses = Object.entries(op.responses ?? {}).map(([c, r]) => responseSummary(spec, c, r));
  const success = responses.filter((r) => /^2/.test(r.code));
  const errors = responses.filter((r) => !/^2/.test(r.code));
  for (const r of success) {
    const media = r.content?.["application/json"] ?? r.content?.["text/plain"];
    const names = media?.schema ? schemaNames(spec, media.schema) : [];
    const links = names
      .map((n) => {
        const bare = n.replace(/^array of /, "");
        const a = objectAnchors.get(bare);
        return a ? `[${n}](${a})` : `\`${n}\``;
      })
      .join(" or ");
    out += `**\`${r.code}\`**${links ? ` — ${links}` : ""}\n\n${mdx(r.description)}\n\n`;
  }
  if (errors.length) {
    out += `**Errors**\n\n| Status | When |\n|---|---|\n`;
    for (const r of errors) out += `| \`${r.code}\` | ${mdx(r.description).replace(/\n+/g, " ").replace(/\|/g, "\\|")} |\n`;
    out += "\n";
  }

  // Sample
  const requestExample = bodyMedia ? firstExample(bodyContent) : undefined;
  const query = {};
  for (const p of queryParams) {
    if (p.required || p.schema?.default !== undefined) query[p.name] = p.schema?.default ?? exampleFor(spec, p.schema);
  }
  const s = samples({
    baseUrl,
    method,
    urlPath,
    query,
    body: bodySchema ? (requestExample !== undefined ? requestExample : bodyIsText ? "" : exampleFor(spec, bodySchema)) : undefined,
    bodyIsText,
    auth: secured,
  });
  const okResp = success[0];
  let responseExample = okResp ? firstExample(okResp.content) : undefined;
  if (responseExample === undefined && okResp?.content) {
    const media = okResp.content["application/json"];
    if (media?.schema) responseExample = exampleFor(spec, media.schema);
  }
  const responseText =
    responseExample === undefined
      ? undefined
      : typeof responseExample === "string"
        ? responseExample
        : JSON.stringify(responseExample, null, 2);

  out += `<ApiExample\n  id="${id}"\n  title="${attr(title)}"\n  method="${method.toUpperCase()}"\n  path="${attr(urlPath)}"\n  request={{\n`;
  for (const [lang, code] of Object.entries(s)) out += `    ${lang}: \`${tpl(code)}\`,\n`;
  out += `  }}\n`;
  if (responseText !== undefined) out += `  response={\`${tpl(responseText)}\`}\n`;
  out += `/>\n\n`;
  return out;
}

function renderWebhook(ctx, { name, op, params }, apiId) {
  const { spec } = ctx;
  const title = op.summary ?? name;
  const id = `${apiId}-${slugify(name)}`;
  let out = `## ${mdx(title)}\n\n`;
  out += `<Endpoint method="POST" path="your callbackUrl" auth={false} />\n\n`;
  out += `${mdx(op.description ?? "")}\n\n`;
  const headerParams = params.filter((p) => p.in === "header");
  if (headerParams.length) {
    out += `### Headers\n\n<Attributes>\n${headerParams
      .map((p) => renderProperty(spec, p.name, { ...(p.schema ?? {}), description: p.description }, !!p.required, new Set(), 0))
      .join("\n")}\n</Attributes>\n\n`;
  }
  const bodyContent = resolve(spec, op.requestBody).content;
  const bodySchema = resolve(spec, bodyContent["application/json"].schema);
  out += `### Body\n\n${renderSchemaAttributes(spec, bodySchema, new Set([bodySchema.__name]), 0)}\n\n`;
  out += `### Your response\n\n`;
  for (const [code, r] of Object.entries(op.responses ?? {})) out += `**\`${code}\`** — ${mdx(resolve(spec, r).description)}\n\n`;
  const example = firstExample(bodyContent);
  const body = JSON.stringify(example, null, 2);
  const curl = `# Example delivery VINR makes to your endpoint\ncurl -X POST "https://pos.example.com/vinr/callbacks" \\\n  -H "Content-Type: application/json" \\\n  -H "X-Brik-Signature: t=1755939002,v1=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08" \\\n  -d '${indent(body, 2)}'`;
  const node = `import crypto from 'node:crypto';\n\n// Express handler — read the RAW body before any JSON parsing.\napp.post('/vinr/callbacks', express.raw({ type: 'application/json' }), (req, res) => {\n  const header = req.get('X-Brik-Signature') ?? '';\n  const { t, v1 } = Object.fromEntries(header.split(',').map((kv) => kv.split('=')));\n  const expected = crypto\n    .createHmac('sha256', process.env.VINR_CALLBACK_SECRET)\n    .update(\`\${t}.\${req.body.toString('utf8')}\`)\n    .digest('hex');\n  const fresh = Math.abs(Date.now() / 1000 - Number(t)) < 300;\n  if (!fresh || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1))) {\n    return res.status(401).end();\n  }\n  const transaction = JSON.parse(req.body.toString('utf8'));\n  // The last callback for a requestId is the current truth; repeats are no-ops.\n  await recordOutcome(transaction.requestId, transaction);\n  res.status(200).end();\n});`;
  const python = `import hashlib, hmac, os, time\nfrom flask import Flask, request, abort\n\napp = Flask(__name__)\n\n@app.post("/vinr/callbacks")\ndef vinr_callback():\n    header = dict(kv.split("=", 1) for kv in request.headers["X-Brik-Signature"].split(","))\n    raw = request.get_data()  # raw bytes, before JSON parsing\n    expected = hmac.new(\n        os.environ["VINR_CALLBACK_SECRET"].encode(),\n        f"{header['t']}.".encode() + raw,\n        hashlib.sha256,\n    ).hexdigest()\n    if abs(time.time() - int(header["t"])) > 300 or not hmac.compare_digest(expected, header["v1"]):\n        abort(401)\n    transaction = request.get_json(force=True)\n    record_outcome(transaction["requestId"], transaction)  # idempotent\n    return "", 200`;
  out += `<ApiExample\n  id="${id}"\n  title="${attr(title)}"\n  method="POST"\n  path="callbackUrl"\n  request={{\n    curl: \`${tpl(curl)}\`,\n    node: \`${tpl(node)}\`,\n    python: \`${tpl(python)}\`,\n  }}\n  response={\`${tpl(body)}\`}\n/>\n\n`;
  return out;
}

/* ----------------------------------------------------------------------------
 * Object sections
 * ------------------------------------------------------------------------- */

function renderObject(ctx, objCfg, apiId, pageSlug) {
  const { spec } = ctx;
  const schema = getByPointer(spec, `#/components/schemas/${objCfg.schema}`);
  if (!schema) {
    console.warn(`  ! schema ${objCfg.schema} not found`);
    return "";
  }
  const r = resolve(spec, { $ref: `#/components/schemas/${objCfg.schema}` });
  const title = objCfg.title;
  let out = `## ${mdx(title)}\n\n`;
  const text = objCfg.text ?? r.description ?? "";
  if (text) out += `${mdx(text)}\n\n`;
  if (objCfg.text && r.description && r.description !== objCfg.text) out += `${mdx(r.description)}\n\n`;

  if (r.enum) {
    out += `| Value | |\n|---|---|\n`;
    for (const v of r.enum) out += `| \`${v}\` | |\n`;
    out = out.replace(/\| Value \| \|\n\|---\|---\|\n/, "**Possible values**\n\n").replace(/\| `([^`]+)` \| \|\n/g, "- `$1`\n");
    out += "\n";
  } else {
    const attrs = renderSchemaAttributes(spec, r, new Set([objCfg.schema]), 0);
    out += attrs ? attrs + "\n\n" : "";
  }

  let example = objCfg.example ? getByPointer(spec, objCfg.example) : undefined;
  if (example === undefined && !r.enum) example = exampleFor(spec, r, new Set([objCfg.schema]));
  if (example !== undefined && example !== null && !r.enum) {
    const id = `${apiId}-${pageSlug}-${slugify(objCfg.schema)}`;
    out += `<ApiExample\n  id="${id}"\n  title="${attr(title)}"\n  request={{}}\n  response={\`${tpl(JSON.stringify(example, null, 2))}\`}\n/>\n\n`;
  }
  return out;
}

/* ----------------------------------------------------------------------------
 * Page assembly
 * ------------------------------------------------------------------------- */

function frontmatter(page, api) {
  return `---\ntitle: ${JSON.stringify(page.title)}\ndescription: ${JSON.stringify(page.description)}\napi: ${JSON.stringify(api.label)}\ngenerated: true\npriority: "P0"\n---\n\n`;
}

function buildAnchors(api, spec) {
  const anchors = new Map();
  for (const page of api.pages) {
    for (const obj of page.objects ?? []) {
      anchors.set(obj.schema, `/api-reference/${page.slug}#${slugify(obj.title)}`);
    }
  }
  return anchors;
}

function endpointIndex(ctx, page, apiId, baseUrl) {
  const rows = [];
  for (const opId of page.ops) {
    const found = findOperation(ctx.spec, opId);
    if (!found) continue;
    rows.push(`- <code>${found.method.toUpperCase()}</code> [\`${found.path}\`](#${slugify(found.op.summary ?? opId)}) — ${mdx(found.op.summary ?? opId)}`);
  }
  for (const wh of page.webhooks ?? []) {
    const found = findWebhook(ctx.spec, wh);
    if (found) rows.push(`- <code>POST</code> \`your callbackUrl\` — ${mdx(found.op.summary ?? wh)}`);
  }
  if (!rows.length) return "";
  return `<EndpointList base="${attr(baseUrl)}">\n\n${rows.join("\n")}\n\n</EndpointList>\n\n`;
}

/**
 * Guides that teach each operation: every non-reference page that links to
 * "/api-reference/<page>#<anchor>". Each operation in the reference then links
 * back to them ("Guide: …"), so the two halves of the site point at each other.
 */
function buildGuideIndex() {
  const docsRoot = path.join(root, "content", "docs");
  const index = new Map(); // "/api-reference/<page>#<anchor>" -> [{ url, title }]
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name !== "api-reference") walk(p);
        continue;
      }
      if (!e.name.endsWith(".mdx")) continue;
      const src = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
      const title = src.match(/^title:\s*"?(.*?)"?\s*$/m)?.[1] ?? e.name;
      const rel = path.relative(docsRoot, p).split(path.sep).join("/").replace(/\.mdx$/, "").replace(/(^|\/)index$/, "");
      const url = "/docs/" + rel;
      for (const m of src.matchAll(/\/api-reference\/([a-z0-9-]+)#([a-z0-9-]+)/g)) {
        const key = `/api-reference/${m[1]}#${m[2]}`;
        if (!index.has(key)) index.set(key, []);
        const list = index.get(key);
        if (!list.some((g) => g.url === url)) list.push({ url, title, landing: /^pageType:\s*landing/m.test(src) });
      }
    }
  };
  walk(docsRoot);
  return index;
}
const GUIDES = buildGuideIndex();

/** "Guide: …" line for one operation, preferring guides over landing pages; at most two. */
function guideLine(pageSlug, anchorSlug) {
  const list = (GUIDES.get(`/api-reference/${pageSlug}#${anchorSlug}`) ?? [])
    .slice()
    .sort((a, b) => Number(a.landing) - Number(b.landing) || a.url.length - b.url.length)
    .slice(0, 2);
  if (!list.length) return "";
  const links = list.map((g) => `[${g.title.replace(/[\[\]]/g, "")}](${g.url})`).join(" · ");
  return `<p className="api-guide-link">${list.length > 1 ? "Guides" : "Guide"}: ${links}</p>\n\n`;
}
let GUIDE_COVERED = 0;
let GUIDE_TOTAL = 0;

/** operationId → new reference URL, keyed as "<api-id>-api/<operationId>" to match docs.vinr.com's old URLs. */
const OP_MAP = {};

function generate() {
  fs.mkdirSync(outDir, { recursive: true });
  const produced = new Set();
  const metaPages = [...HANDWRITTEN.core.map((s) => s)];
  // core section header is implicit; add separators per API
  const meta = ["index", "---Core concepts---", ...HANDWRITTEN.core.filter((s) => s !== "index")];

  for (const api of APIS) {
    console.log(`\n${api.label} (${api.file})`);
    const spec = loadSpec(api.file);
    const baseUrl = spec.servers?.[0]?.url ?? "https://api.vinr.com";
    const ctx = { spec, objectAnchors: buildAnchors(api, spec) };
    meta.push(`---${api.label}---`);
    for (const page of api.pages) {
      let body = frontmatter(page, api);
      body += `${page.intro.trim()}\n\n`;
      body += endpointIndex(ctx, page, api.id, baseUrl);
      for (const obj of page.objects ?? []) body += renderObject(ctx, obj, api.id, page.slug);
      for (const opId of page.ops) {
        const found = findOperation(spec, opId);
        if (!found) {
          console.warn(`  ! operation ${opId} not found`);
          continue;
        }
        body += renderOperation(ctx, found, api.id, baseUrl, page.slug);
        OP_MAP[`${api.id}-api/${opId}`] = `/api-reference/${page.slug}#${slugify(found.op.summary ?? opId)}`;
      }
      for (const wh of page.webhooks ?? []) {
        const found = findWebhook(spec, wh);
        if (!found) {
          console.warn(`  ! webhook ${wh} not found`);
          continue;
        }
        body += renderWebhook(ctx, found, api.id);
        OP_MAP[`${api.id}-api/${wh}`] = `/api-reference/${page.slug}#${slugify(found.op.summary ?? wh)}`;
      }
      const file = path.join(outDir, `${page.slug}.mdx`);
      fs.writeFileSync(file, body.replace(/\n{3,}/g, "\n\n"), "utf8");
      produced.add(`${page.slug}.mdx`);
      meta.push(page.slug);
      console.log(`  wrote ${page.slug}.mdx (${body.length.toLocaleString()} chars)`);
    }
  }
  if (HANDWRITTEN.sdks.length) meta.push("---Client libraries---", ...HANDWRITTEN.sdks);

  // Remove stale generated pages (anything not handwritten and not produced).
  const keep = new Set([...HANDWRITTEN.core, ...HANDWRITTEN.sdks].map((s) => `${s}.mdx`));
  for (const f of fs.readdirSync(outDir)) {
    if (f === "meta.json") continue;
    if (!produced.has(f) && !keep.has(f)) {
      fs.unlinkSync(path.join(outDir, f));
      console.log(`  removed stale ${f}`);
    }
  }
  fs.writeFileSync(
    path.join(outDir, "meta.json"),
    JSON.stringify({ root: true, title: "API reference", icon: "Code", pages: meta }, null, 2) + "\n",
    "utf8",
  );
  console.log(`\nmeta.json: ${meta.length} entries`);
  // The specs' own operation links (/api-reference/<api>-api/<operationId>) →
  // the resource page and anchor that now documents that operation.
  for (const f of produced) {
    const p = path.join(outDir, f);
    const src = fs.readFileSync(p, "utf8");
    const out = src.replace(/\(\/api-reference\/([a-z-]+-api)\/([A-Za-z0-9]+)\)/g, (m, api, op) => {
      const target = OP_MAP[`${api}/${op}`];
      if (!target) {
        console.warn(`  ! no mapping for /api-reference/${api}/${op} in ${f}`);
        return m;
      }
      return `(${target})`;
    });
    if (out !== src) fs.writeFileSync(p, out, "utf8");
  }
  // Old docs.vinr.com reference URLs (/api-reference/<api>-api/<operationId>) →
  // new pages. Consumed by next.config.mjs redirects and the docs importer.
  fs.writeFileSync(path.join(root, "lib", "api-op-map.json"), JSON.stringify(OP_MAP, null, 2) + "\n", "utf8");
  console.log(`lib/api-op-map.json: ${Object.keys(OP_MAP).length} operations`);
  console.log(`guide links: ${GUIDE_COVERED} of ${GUIDE_TOTAL} operations link to a guide`);
  void metaPages;
}

generate();
