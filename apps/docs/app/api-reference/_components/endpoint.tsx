import type { ReactNode } from "react";

/**
 * Stripe-style endpoint signature line rendered under an endpoint heading in
 * the API reference: a colored method badge, the path in monospace, and a
 * small note on whether the call needs your API key.
 *
 * ```mdx
 * <Endpoint method="POST" path="/payments/authorization" auth />
 * ```
 */
const METHOD_TONE: Record<string, string> = {
  GET: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  POST: "bg-vinr-500/15 text-vinr-300 border-vinr-500/30",
  PUT: "bg-yellow/15 text-yellow border-yellow/30",
  PATCH: "bg-yellow/15 text-yellow border-yellow/30",
  DELETE: "bg-red/15 text-red border-red/30",
};

export function Endpoint({ method, path, auth = true }: { method: string; path: string; auth?: boolean }) {
  const tone = METHOD_TONE[method.toUpperCase()] ?? METHOD_TONE.POST;
  return (
    <div className="not-prose my-4 flex flex-wrap items-center gap-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2">
      <span className={`rounded border px-1.5 py-px font-mono text-[11px] font-semibold uppercase tracking-[0.04em] ${tone}`}>
        {method.toUpperCase()}
      </span>
      <code className="font-mono text-[13px] text-fd-foreground">{path}</code>
      <span className="ms-auto text-[11px] text-fd-muted-foreground">
        {auth ? "Requires X-Api-Key" : "No API key — browser-safe"}
      </span>
    </div>
  );
}

/**
 * Compact list of every endpoint on the page, shown right under the intro
 * (Stripe lists them on the right rail; we keep them inline so they're in the
 * reading flow and indexable).
 */
export function EndpointList({ base, children }: { base: string; children: ReactNode }) {
  return (
    <div className="my-6 rounded-xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-[13px] [&_a]:text-vinr-300 [&_a]:no-underline [&_a:hover]:underline [&_code]:rounded [&_code]:bg-white/[0.06] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11.5px] [&_li]:my-1 [&_ul]:my-0 [&_ul]:list-none [&_ul]:pl-0">
      <div className="mb-2 font-mono text-[11px] font-medium uppercase tracking-[0.04em] text-fd-muted-foreground">
        Endpoints · base URL <code>{base}</code>
      </div>
      {children}
    </div>
  );
}
