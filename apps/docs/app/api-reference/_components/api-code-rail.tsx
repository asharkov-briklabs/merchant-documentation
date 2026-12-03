"use client";

import { API_LANGUAGES, useApiRef, type ApiSample, type LangId } from "./api-ref-context";
import { CopyButton } from "./copy-button";

// Keep in sync with `servers[0].url` in apps/docs/openapi/*.yaml.
export const API_BASE_URL = "https://edge.vinr.com";
const BASE_URLS = `https://edge.vinr.com   # Payments API, Checkout API
https://api.vinr.com    # Transactions API, In-person API`;

/** Auth bootstrap shown in the default rail when a page has no <ApiExample>.
 *  VINR ships no server SDKs — every sample is plain HTTP with the X-Api-Key header. */
const AUTH_SNIPPETS: Record<LangId, string> = {
  curl: `curl https://api.vinr.com/transactions?size=5 \\
  -H "X-Api-Key: $VINR_API_KEY"`,
  node: `const res = await fetch('https://api.vinr.com/transactions?size=5', {
  headers: { 'X-Api-Key': process.env.VINR_API_KEY },
});
const page = await res.json();`,
  python: `import os, requests

page = requests.get(
    "https://api.vinr.com/transactions",
    headers={"X-Api-Key": os.environ["VINR_API_KEY"]},
    params={"size": 5},
).json()`,
  php: `$ch = curl_init('https://api.vinr.com/transactions?size=5');
curl_setopt_array($ch, [
  CURLOPT_HTTPHEADER => ['X-Api-Key: ' . getenv('VINR_API_KEY')],
  CURLOPT_RETURNTRANSFER => true,
]);
$page = json_decode(curl_exec($ch), true);`,
  java: `HttpRequest request = HttpRequest.newBuilder()
    .uri(URI.create("https://api.vinr.com/transactions?size=5"))
    .header("X-Api-Key", System.getenv("VINR_API_KEY"))
    .GET()
    .build();
HttpResponse<String> response = HttpClient.newHttpClient()
    .send(request, HttpResponse.BodyHandlers.ofString());`,
  dotnet: `using var client = new HttpClient();
client.DefaultRequestHeaders.Add("X-Api-Key", Environment.GetEnvironmentVariable("VINR_API_KEY"));
var page = await client.GetStringAsync("https://api.vinr.com/transactions?size=5");`,
};

const INSTALL: Record<LangId, string> = {
  curl: "# Plain HTTPS — nothing to install.",
  node: "# fetch is built into Node.js 18+.\n# Browser card fields: npm install @vinr/elements",
  python: "pip install requests",
  php: "# ext-curl ships with the standard PHP distribution.",
  java: "# java.net.http ships with Java 11+.",
  dotnet: "# System.Net.Http ships with .NET.",
};

/** Resolve the request snippet for the active language, falling back sensibly. */
function pickRequest(req: ApiSample["request"], lang: LangId): { lang: LangId; code: string } | null {
  if (req[lang]) return { lang, code: req[lang]! };
  for (const l of API_LANGUAGES) if (req[l.id]) return { lang: l.id, code: req[l.id]! };
  return null;
}

/** Sticky right-hand code panel (Stripe-style). Shows the active endpoint's
 *  request/response, or an auth/install primer when the page has no examples. */
export function ApiCodeRail() {
  const { samples, activeId, lang } = useApiRef();
  const active = samples.find((s) => s.id === activeId) ?? samples[0] ?? null;

  return (
    <div className="flex flex-col gap-3 py-6 lg:sticky lg:top-14 lg:max-h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:pr-6">
      <BaseUrlCard />
      {active ? <ExamplePanel sample={active} lang={lang} /> : <DefaultPanel lang={lang} />}
    </div>
  );
}

function BaseUrlCard() {
  return (
    <CodeCard label="Base URLs" copyValue={BASE_URLS}>
      <CodeBlock code={BASE_URLS} />
    </CodeCard>
  );
}

function ExamplePanel({ sample, lang }: { sample: ApiSample; lang: LangId }) {
  const req = pickRequest(sample.request, lang);
  const hasAnyRequest = Object.values(sample.request).some(Boolean);
  // An object section (e.g. "The session object") registers no request —
  // show only the example object, labeled with the section title.
  if (!hasAnyRequest) {
    return sample.response ? (
      <CodeCard label={sample.title} accent copyValue={sample.response}>
        <CodeBlock code={sample.response} />
      </CodeCard>
    ) : null;
  }
  return (
    <>
      <CodeCard
        label={
          sample.method || sample.path
            ? `${sample.method ?? ""} ${sample.path ?? ""}`.trim()
            : sample.title
        }
        accent
        copyValue={req?.code}
      >
        {req ? (
          <CodeBlock code={req.code} />
        ) : (
          <p className="px-3.5 py-3 text-[12.5px] text-vinr-50/45">No example for this language.</p>
        )}
      </CodeCard>
      {sample.response && (
        <CodeCard label="Response" copyValue={sample.response}>
          <CodeBlock code={sample.response} />
        </CodeCard>
      )}
    </>
  );
}

function DefaultPanel({ lang }: { lang: LangId }) {
  return (
    <>
      <CodeCard label="Authentication" copyValue={AUTH_SNIPPETS[lang]}>
        <CodeBlock code={AUTH_SNIPPETS[lang]} />
      </CodeCard>
      <CodeCard label="Install" copyValue={INSTALL[lang]}>
        <CodeBlock code={INSTALL[lang]} />
      </CodeCard>
    </>
  );
}

function CodeCard({
  label,
  children,
  accent,
  copyValue,
}: {
  label: string;
  children: React.ReactNode;
  accent?: boolean;
  copyValue?: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-vinr-800/70">
      <div
        className={[
          "flex h-9 items-center justify-between border-b border-white/[0.06] pl-3.5 pr-1.5",
          accent ? "bg-vinr-500/[0.12]" : "bg-white/[0.02]",
        ].join(" ")}
      >
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-vinr-50/55">
          {label}
        </span>
        {copyValue && <CopyButton value={copyValue} />}
      </div>
      {children}
    </div>
  );
}

function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto px-3.5 py-3 text-[12.5px] leading-[1.6] text-vinr-50/85">
      <code className="font-mono">{code}</code>
    </pre>
  );
}
