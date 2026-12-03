/**
 * Build a Postman v2.1 collection (importable into Bruno too) from the four
 * VINR OpenAPI documents, with collection variables for the two base URLs and
 * the API key, and the example request body from each operation.
 *
 *   node scripts/generate-postman.mjs
 * → public/tools/vinr-api.postman_collection.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const specs = [
  { file: "payments.yaml", name: "Payments API", base: "{{edgeUrl}}" },
  { file: "checkout.yaml", name: "Checkout API", base: "{{edgeUrl}}" },
  { file: "transactions.yaml", name: "Transactions API", base: "{{apiUrl}}" },
  { file: "in-person.yaml", name: "In-person API", base: "{{apiUrl}}" },
];

const EX = { transactionRef: "018f1e2b-8b3a-7c3e-9c2a-1f2b3c4d5e6f", txRef: "0198f2c1-7a10-7bb2-9e01-3d5c4a9f1122", id: "018f1e2b-8b3a-7c3e-9c2a-1f2b3c4d5e6f", tokenValue: "dx5jaAk333Akom", accountId: "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b4", locationId: "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b3", terminalId: "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b5" };

function deref(spec, obj) {
  if (obj && obj.$ref) {
    const target = obj.$ref.replace(/^#\//, "").split("/").reduce((o, k) => o?.[k.replace(/~1/g, "/")], spec);
    return { ...deref(spec, target), ...Object.fromEntries(Object.entries(obj).filter(([k]) => k !== "$ref")) };
  }
  return obj;
}
function firstExample(content) {
  const media = content?.["application/json"] ?? content?.["text/plain"];
  if (!media) return undefined;
  if (media.examples) return Object.values(media.examples)[0]?.value;
  return media.example;
}

const collection = {
  info: {
    name: "VINR API",
    description: "Payments, Checkout, Transactions and In-person APIs. Set apiKey, and switch edgeUrl/apiUrl to the sandbox hosts once the sandbox opens. Generated from the OpenAPI documents at https://docs.vinr.com/openapi/.",
    schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  variable: [
    { key: "edgeUrl", value: "https://edge.vinr.com" },
    { key: "apiUrl", value: "https://api.vinr.com" },
    { key: "apiKey", value: "api_your_key_here" },
  ],
  item: [],
};

for (const s of specs) {
  const spec = yaml.load(fs.readFileSync(path.join(root, "openapi", s.file), "utf8"));
  const byTag = new Map();
  for (const [p, item] of Object.entries(spec.paths ?? {})) {
    for (const [method, op] of Object.entries(item)) {
      if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
      const tag = op.tags?.[0] ?? "Other";
      const params = [...(item.parameters ?? []), ...(op.parameters ?? [])].map((x) => deref(spec, x));
      const secured = op.security ? op.security.length > 0 : true;
      const pathWithVars = p.replace(/\{(\w+)\}/g, (_, k) => EX[k] ?? EX.id);
      const query = params.filter((x) => x.in === "query" && (x.required || x.schema?.default !== undefined)).map((x) => ({ key: x.name, value: String(x.schema?.default ?? ""), description: x.description }));
      const body = op.requestBody ? deref(spec, op.requestBody) : null;
      const isText = body && !body.content?.["application/json"] && body.content?.["text/plain"];
      const example = body ? firstExample(body.content) : undefined;
      const headers = [];
      if (secured) headers.push({ key: "X-Api-Key", value: "{{apiKey}}" });
      if (body) headers.push({ key: "Content-Type", value: isText ? "text/plain" : "application/json" });
      const request = {
        method: method.toUpperCase(),
        header: headers,
        url: { raw: `${s.base}${pathWithVars}${query.length ? "?" + query.map((q) => `${q.key}=${q.value}`).join("&") : ""}`, host: [s.base], path: pathWithVars.split("/").filter(Boolean), query },
        description: op.description ?? "",
      };
      if (body) request.body = { mode: "raw", raw: isText ? String(example ?? "") : JSON.stringify(example ?? {}, null, 2), options: { raw: { language: isText ? "text" : "json" } } };
      if (!byTag.has(tag)) byTag.set(tag, []);
      byTag.get(tag).push({ name: op.summary ?? op.operationId, request });
    }
  }
  collection.item.push({ name: s.name, description: spec.info?.description ?? "", item: [...byTag.entries()].map(([tag, items]) => ({ name: tag, item: items })) });
}

const out = path.join(root, "public", "tools", "vinr-api.postman_collection.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(collection, null, 2), "utf8");
const count = collection.item.reduce((n, api) => n + api.item.reduce((m, f) => m + f.item.length, 0), 0);
console.log(`wrote ${path.relative(root, out)} with ${count} requests`);
