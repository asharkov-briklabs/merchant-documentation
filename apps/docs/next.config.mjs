import { createMDX } from "fumadocs-mdx/next";
import { withSentryConfig } from "@sentry/nextjs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { readFileSync } from "node:fs";

const withMDX = createMDX();

/** operationId → new reference URL, written by scripts/generate-api-reference.mjs */
const apiOpMap = JSON.parse(
  readFileSync(new URL("./lib/api-op-map.json", import.meta.url), "utf8"),
);

/** Old URL → new URL after the Stripe-style restructure (scripts/apply-restructure.py). */
const restructure = JSON.parse(
  readFileSync(new URL("./lib/restructure-redirects.json", import.meta.url), "utf8"),
);
/** Follow the restructure map so no redirect points at another redirect. */
const final = (url) => {
  const [path, hash] = url.split("#");
  const to = restructure[path] ?? path;
  return hash ? `${to}#${hash}` : to;
};

const __dirname = dirname(fileURLToPath(import.meta.url));

// CSP is now generated per-request in middleware.ts with a cryptographic nonce,
// replacing the static 'unsafe-inline' baseline that was here. The remaining
// headers below are response-level and don't need to be per-request.
const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,

  // NOTE: `output: "standalone"` is intentionally NOT used. The app is run
  // with `next start` (see Dockerfile / DEPLOYMENT.md) — equally
  // platform-agnostic, no Vercel coupling, and behaves identically to production.

  // The Ask-AI retrieval index reads the raw .mdx files from disk at request
  // time (lib/docs-retrieval.ts). Those paths are computed dynamically, so
  // Vercel's serverless file-tracing won't bundle `content/` into the
  // function on its own — without this the assistant silently loses its
  // grounding in production. `outputFileTracingRoot` points tracing at the
  // pnpm monorepo root so the relative include resolves correctly.
  // (Promoted from `experimental` in Next.js 16.)
  outputFileTracingRoot: join(__dirname, "../.."),
  outputFileTracingIncludes: {
    // content/**/* covers the raw .mdx files (still needed for /api/md).
    // .embeddings/index.json is the pre-built vector index for Ask-AI.
    "/api/ask": ["./content/**/*", "./.embeddings/index.json"],
    // The /api/md/* raw-Markdown endpoint reads .mdx from disk too.
    "/api/md/[[...slug]]": ["./content/**/*"],
    // The docs MCP server reads the .mdx files and the OpenAPI documents.
    "/api/mcp": ["./content/**/*", "./public/openapi/*"],
    "/llms-full.txt": ["./content/**/*"],
  },

  async headers() {
    // SITE_NOINDEX=true (preview deployments): tell search engines not to index any page.
    const noindex = process.env.SITE_NOINDEX === "true" ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : [];
    return [{ source: "/:path*", headers: [...securityHeaders, ...noindex] }];
  },

  async redirects() {
    // The API reference moved out of the docs tree onto its own dedicated
    // screen at /api-reference (the docs.stripe.com/api equivalent — the literal
    // /api path is reserved for route handlers like /api/ask). Keep the old
    // /docs/api-reference URLs (inbound links / SEO) working.
    const legacy = [
      { source: "/docs/api-reference", destination: "/api-reference", permanent: true },
      { source: "/docs/api-reference/:path*", destination: "/api-reference/:path*", permanent: true },
      // fumadocs-openapi generates no index page for /api (the raw spec browser),
      // so send the root to the curated Stripe-style reference instead.
      { source: "/api", destination: "/api-reference", permanent: false },
      // docs.vinr.com's original reference URLs (/api-reference/<api>-api/<operationId>)
      // → the resource page + anchor that now documents that operation.
      ...Object.entries(apiOpMap).map(([from, to]) => ({
        source: `/api-reference/${from}`,
        destination: to,
        permanent: true,
      })),
      // Payments restructure: flat pages moved into subfolders or renamed.
      { source: "/docs/payments/online-payments", destination: "/docs/payments/online", permanent: true },
      { source: "/docs/payments/refunds", destination: "/docs/payments/operations/refunds", permanent: true },
      { source: "/docs/payments/disputes", destination: "/docs/operations/disputes", permanent: true },
      // Pages removed after the 2026-10-09 questionnaire answers.
      { source: "/docs/payments/in-app/:path*", destination: "/docs/payments/mobile-apps", permanent: true },
      { source: "/docs/integration/mobile-sdks", destination: "/docs/payments/mobile-apps", permanent: true },
      { source: "/docs/payments/checkout-studio/:path*", destination: "/docs/operations/reports", permanent: true },
      { source: "/docs/payments/payment-operations/radar", destination: "/docs/operations/risk/fraud", permanent: true },
      { source: "/docs/operations/risk-management", destination: "/docs/operations/risk/fraud", permanent: true },
      { source: "/docs/payments/payment-operations/disputes", destination: "/docs/operations/disputes", permanent: true },
      { source: "/docs/getting-started/glossary", destination: "/docs/get-started/glossary", permanent: true },
      // "Coming soon" stubs removed 2026-10-09 — each duplicated a verified page.
      { source: "/docs/payments/payment-page/:path*", destination: "/docs/payments/checkout/customize", permanent: true },
      { source: "/docs/payments/find-your-use-case", destination: "/docs/get-started/choose-integration", permanent: true },
      { source: "/docs/payments/payment-operations/payouts", destination: "/docs/operations/payouts", permanent: true },
      { source: "/docs/troubleshooting/result-codes", destination: "/docs/developers/response-codes", permanent: true },
      { source: "/docs/troubleshooting/error-codes", destination: "/docs/developers/errors", permanent: true },
      { source: "/docs/troubleshooting/declines-and-failures", destination: "/docs/payments/operations/declines", permanent: true },
      // Removed after the round-2 answers (2026-10-23): no virtual terminal, no unreferenced refunds.
      { source: "/docs/payments/omnichannel/moto", destination: "/docs/payments/direct-api/phone-and-mail-orders", permanent: true },
      { source: "/docs/payments/in-person/refunds", destination: "/docs/payments/in-person/cloud-pos/refunds", permanent: true },
    ];
    // Restructure: every moved, merged or parked page redirects to its new home.
    // Exact pages first, then the older wildcard rules with their targets brought up to date.
    const moved = Object.entries(restructure).map(([source, destination]) => ({ source, destination, permanent: true }));
    const seen = new Set(moved.map((r) => r.source));
    const head = legacy.slice(0, 3);
    const rest = legacy
      .slice(3)
      .filter((r) => !seen.has(r.source))
      .map((r) => ({ ...r, destination: final(r.destination) }))
      .filter((r) => r.source !== r.destination);
    return [...head, ...moved, ...rest];
  },
};

// The `dev` script runs plain `next dev` (no --turbo), so Turbopack is already
// off; no config surgery needed. If Turbopack is ever desired, validate it
// against fumadocs-ui's client components first.
//
// withSentryConfig wraps the build to upload source maps and auto-instrument
// server functions. Source-map upload only happens when SENTRY_AUTH_TOKEN +
// org/project are set, so local/CI builds without them are unaffected.
export default withSentryConfig(withMDX(config), {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
});
