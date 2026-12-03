/**
 * Give every cURL example on a guide page the same six languages the API
 * reference shows: cURL, Node.js, Python, PHP, Java and .NET.
 *
 *   node scripts/guide-samples.mjs            # rewrite content/docs (guides only)
 *   node scripts/guide-samples.mjs --check    # report blocks that would change, write nothing
 *
 * - A bare ```bash block holding one `curl` call to a VINR host becomes a <Tabs> group.
 * - An existing <Tabs> group whose first tab is cURL keeps its hand-written tabs and gains
 *   the missing languages, generated from the cURL call.
 * Tabs share groupId="language", so a reader's choice follows them across pages.
 * The cURL text is kept exactly as written. Idempotent: groups that already have all six
 * languages are left alone. API-reference pages are not touched (they have their own rail).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, "..", "content", "docs");
const CHECK = process.argv.includes("--check");
const KEY_ENV = "VINR_API_KEY";
const LANGS = ["cURL", "Node.js", "Python", "PHP", "Java", ".NET"];
const FENCE = { "cURL": "bash", "Node.js": "js", "Python": "python", "PHP": "php", "Java": "java", ".NET": "csharp" };

function indent(s, n) {
  const pad = " ".repeat(n);
  return s.split("\n").map((l, i) => (i === 0 ? l : pad + l)).join("\n");
}
function toPhp(v, lvl = 0) {
  const pad = "  ".repeat(lvl + 1);
  const end = "  ".repeat(lvl);
  if (Array.isArray(v)) return `[\n${v.map((x) => pad + toPhp(x, lvl + 1)).join(",\n")}\n${end}]`;
  if (v && typeof v === "object") return `[\n${Object.entries(v).map(([k, x]) => `${pad}'${k}' => ${toPhp(x, lvl + 1)}`).join(",\n")}\n${end}]`;
  if (typeof v === "string") return `'${v.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  if (v === null) return "null";
  return String(v);
}
function toPython(v, lvl = 0) {
  const pad = "    ".repeat(lvl + 1);
  const end = "    ".repeat(lvl);
  if (Array.isArray(v)) return `[\n${v.map((x) => pad + toPython(x, lvl + 1)).join(",\n")},\n${end}]`;
  if (v && typeof v === "object") return `{\n${Object.entries(v).map(([k, x]) => `${pad}"${k}": ${toPython(x, lvl + 1)}`).join(",\n")},\n${end}}`;
  if (typeof v === "string") return JSON.stringify(v);
  if (v === null) return "None";
  if (v === true) return "True";
  if (v === false) return "False";
  return String(v);
}

/** Parse one `curl` command. Returns null when it is not a single plain VINR call. */
function parseCurl(text) {
  const src = text.replace(/\\\r?\n/g, " ").trim();
  if (!/^curl\s/.test(src) || /\n\s*curl\s/.test(text.trim().slice(4))) return null;
  const tokens = [];
  const re = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|(\S+)/g;
  let m;
  while ((m = re.exec(src))) tokens.push(m[1] ?? m[2] ?? m[3]);
  let url = null, method = null, data = null;
  const headers = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === "-X" || t === "--request") method = tokens[++i];
    else if (t === "-H" || t === "--header") headers.push(tokens[++i]);
    else if (t === "-d" || t === "--data" || t === "--data-raw") data = tokens[++i];
    else if (t === "-i" || t === "-s" || t === "-sS") continue;
    else if (/^https?:\/\//.test(t)) url = t;
    else return null; // an option we do not translate
  }
  if (!url || !/^https:\/\/[a-z.]*vinr\.com\//.test(url)) return null;
  let body = null;
  if (data !== null) {
    try { body = JSON.parse(data); } catch { return null; }
  }
  const auth = headers.some((h) => /^x-api-key:/i.test(h));
  return { url, method: (method ?? (data !== null ? "POST" : "GET")).toUpperCase(), body, auth };
}

function generate({ url, method: M, body, auth }) {
  const hasBody = body !== null;
  const json = hasBody ? JSON.stringify(body, null, 2) : null;
  const out = {};

  const nodeHeaders = [];
  if (auth) nodeHeaders.push(`'X-Api-Key': process.env.${KEY_ENV}`);
  if (hasBody) nodeHeaders.push(`'Content-Type': 'application/json'`);
  let node = `const response = await fetch('${url}', {\n  method: '${M}',`;
  if (nodeHeaders.length) node += `\n  headers: {\n    ${nodeHeaders.join(",\n    ")},\n  },`;
  if (hasBody) node += `\n  body: JSON.stringify(${indent(json, 2)}),`;
  out["Node.js"] = node + `\n});\nconst result = await response.json();`;

  let py = `import os\nimport requests\n\nresponse = requests.${M.toLowerCase()}(\n    "${url}",`;
  if (auth) py += `\n    headers={"X-Api-Key": os.environ["${KEY_ENV}"]},`;
  if (hasBody) py += `\n    json=${indent(toPython(body), 4)},`;
  out["Python"] = py + `\n)\nresult = response.json()`;

  const phpHeaders = [];
  if (auth) phpHeaders.push(`'X-Api-Key: ' . getenv('${KEY_ENV}')`);
  if (hasBody) phpHeaders.push(`'Content-Type: application/json'`);
  let php = `$ch = curl_init('${url}');\ncurl_setopt_array($ch, [\n  CURLOPT_CUSTOMREQUEST => '${M}',`;
  if (phpHeaders.length) php += `\n  CURLOPT_HTTPHEADER => [${phpHeaders.join(", ")}],`;
  if (hasBody) php += `\n  CURLOPT_POSTFIELDS => json_encode(${indent(toPhp(body), 2)}),`;
  out["PHP"] = php + `\n  CURLOPT_RETURNTRANSFER => true,\n]);\n$result = json_decode(curl_exec($ch), true);`;

  const javaBody = hasBody ? `"""\n${indent(json, 4)}\n    """` : null;
  const javaMethod =
    M === "GET" ? ".GET()" : M === "DELETE" ? ".DELETE()" : M === "POST" ? `.POST(HttpRequest.BodyPublishers.ofString(${javaBody ?? '""'}))` : `.method("${M}", HttpRequest.BodyPublishers.ofString(${javaBody ?? '""'}))`;
  let java = `HttpClient client = HttpClient.newHttpClient();\nHttpRequest request = HttpRequest.newBuilder()\n    .uri(URI.create("${url}"))`;
  if (auth) java += `\n    .header("X-Api-Key", System.getenv("${KEY_ENV}"))`;
  if (hasBody) java += `\n    .header("Content-Type", "application/json")`;
  out["Java"] = java + `\n    ${javaMethod}\n    .build();\nHttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());\nString result = response.body();`;

  const httpMethod = { GET: "HttpMethod.Get", POST: "HttpMethod.Post", PUT: "HttpMethod.Put", PATCH: "HttpMethod.Patch", DELETE: "HttpMethod.Delete" }[M] ?? "HttpMethod.Post";
  let dotnet = `using var client = new HttpClient();`;
  if (auth) dotnet += `\nclient.DefaultRequestHeaders.Add("X-Api-Key", Environment.GetEnvironmentVariable("${KEY_ENV}"));`;
  dotnet += `\nvar request = new HttpRequestMessage(${httpMethod}, "${url}")`;
  dotnet += hasBody ? `\n{\n    Content = new StringContent("""\n${indent(json, 4)}\n    """, Encoding.UTF8, "application/json")\n};` : ";";
  out[".NET"] = dotnet + `\nvar response = await client.SendAsync(request);\nvar result = await response.Content.ReadAsStringAsync();`;
  return out;
}

function tabsBlock(tabs) {
  const items = tabs.map(([label]) => JSON.stringify(label)).join(", ");
  const body = tabs.map(([label, code, lang]) => `<Tab value=${JSON.stringify(label)}>\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n</Tab>`).join("\n");
  return `<Tabs groupId="language" persist items={[${items}]}>\n${body}\n</Tabs>`;
}

const LABEL_FIX = { curl: "cURL", "Node (fetch)": "Node.js", Node: "Node.js", "Node.js (fetch)": "Node.js" };
let changedBlocks = 0, skipped = 0, files = 0;

function processFile(file) {
  let src = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const before = src;

  // 1) Existing <Tabs> groups: keep their tabs, add missing languages from the cURL tab.
  src = src.replace(/<Tabs[^>]*items=\{\[([^\]]*)\]\}[^>]*>\n([\s\S]*?)\n<\/Tabs>/g, (whole, _items, inner) => {
    const tabs = [...inner.matchAll(/<Tab value="([^"]+)">\n*```(\w*)\n([\s\S]*?)\n```\n*<\/Tab>/g)].map((m) => [LABEL_FIX[m[1]] ?? m[1], m[3], m[2] || "bash"]);
    if (!tabs.length || tabs[0][0] !== "cURL") return whole;
    if (LANGS.every((l) => tabs.some((t) => t[0] === l))) return whole;
    const parsed = parseCurl(tabs[0][1]);
    if (!parsed) { skipped++; return whole; }
    const gen = generate(parsed);
    const have = new Map(tabs.map((t) => [t[0], t]));
    const ordered = LANGS.map((l) => have.get(l) ?? [l, gen[l], FENCE[l]]);
    for (const t of tabs) if (!LANGS.includes(t[0])) ordered.push(t);
    changedBlocks++;
    return tabsBlock(ordered);
  });

  // 2) Bare ```bash blocks with one curl call, outside any <Tabs>.
  const parts = src.split(/(<Tabs[\s\S]*?<\/Tabs>)/g);
  for (let i = 0; i < parts.length; i += 2) {
    parts[i] = parts[i].replace(/^```(?:bash|sh|shell)\n(curl [\s\S]*?)\n```$/gm, (whole, code) => {
      const parsed = parseCurl(code);
      if (!parsed) { skipped++; return whole; }
      const gen = generate(parsed);
      changedBlocks++;
      return tabsBlock(LANGS.map((l) => (l === "cURL" ? [l, code, "bash"] : [l, gen[l], FENCE[l]])));
    });
  }
  src = parts.join("");
  if (src !== before) {
    files++;
    if (!CHECK) fs.writeFileSync(file, src, "utf8");
  }
}

const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { if (e.name !== "api-reference") walk(p); }
    else if (e.name.endsWith(".mdx")) processFile(p);
  }
};
walk(docs);
console.log(`${CHECK ? "would change" : "changed"} ${changedBlocks} code blocks in ${files} pages; ${skipped} cURL blocks left as they are (not a single plain JSON call)`);
