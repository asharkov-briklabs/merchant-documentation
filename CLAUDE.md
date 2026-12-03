# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

VINR merchant documentation site — a public docs portal for the VINR payment platform (deployed at `docs.vinr.com`). It's a Next.js 14 (App Router) site built on **Fumadocs**, with MDX content under `apps/docs/content/docs`, plus an AI "Ask" assistant grounded in those docs.

It's a pnpm monorepo, but currently a single workspace package: `@vinr/docs` at `apps/docs`. Root scripts just `pnpm --filter @vinr/docs ...` through to it.

## Commands

Run from the repo root (they proxy to the docs package). Requires Node ≥18.17 and pnpm ≥9 (`packageManager` pins `pnpm@9.1.0`).

```bash
pnpm install              # --frozen-lockfile in CI
pnpm dev                  # next dev (no Turbopack — see next.config.mjs)
pnpm build                # next build
pnpm lint                 # next lint
pnpm type-check           # tsc --noEmit
pnpm check-links          # validate hand-maintained internal /docs links
```

CI (`.github/workflows/ci.yml`) runs, in order: `type-check` → `lint` → `check-links` → `build`. Match that locally before pushing.

`fumadocs-mdx` codegen (the `.source/` directory) regenerates automatically via `predev`/`prebuild`/`pretype-check` hooks (enabled by `enable-pre-post-scripts=true` in `.npmrc`). Run `pnpm --filter @vinr/docs generate` to force it. There is no test suite; `check-links` is the closest thing to one.

## Architecture

### Content pipeline (Fumadocs)
- MDX lives in `apps/docs/content/docs/<category>/*.mdx`. Top-level folders **are** the categories.
- `source.config.ts` defines the content collections and extends Fumadocs' base frontmatter with custom fields from `lib/schema.ts`.
- `lib/source.ts` is the `loader()` — the single accessor for pages/URLs/titles. Use `source.getPages()` rather than reading the content tree yourself, except where raw text is needed (see Ask-AI).
- Sidebar order/grouping comes from `content/docs/meta.json`.

### The taxonomy is split across several hand-maintained lists — keep them in sync
This is the main footgun. A doc's category, the nav, and the search facets are defined in different places:
- `lib/schema.ts` — `CategoryEnum` (must match the top-level `content/docs` folders) and `PersonaEnum`. A build-time assertion in `app/api/search/route.ts` throws if a content folder is missing from `CategoryEnum`.
- `lib/taxonomy.ts` — `CATEGORIES` registry (label/description/icon per category). Intended single source for the search facet and sidebar product switcher (`ROOTS` in `app/docs/layout.tsx`).
- `lib/nav-taxonomy.ts` — `NAV_GROUPS`, the marketing mega-menu. Intentionally a *curated* view (hand-picked sub-links), **not** a projection of the registry.
- The homepage (`app/page.tsx`) hardcodes link grids (`TRY_TASKS`/`QUICK_LINKS`/`HELP_LINKS`).

`pnpm check-links` (`scripts/check-internal-links.mjs`) scans `app/` and `lib/` for `/docs/...` string literals and asserts each resolves to a real `.mdx` page — this is what catches a renamed page silently 404-ing the nav/homepage. Run it after touching content paths or any of the lists above. There is a tracked plan to consolidate these into one registry; until then, edit them together.

### Frontmatter
Custom fields (all optional) defined in `lib/schema.ts`: `category` (overrides the folder default — only set to classify a doc outside its physical folder), `persona[]`, `priority` (P0/P1/P2, default P1), `lastUpdated`. Persona pages (`app/personas/[persona]/page.tsx`) are driven by the `persona` frontmatter, not by a hardcoded list.

### Ask-AI assistant
- `app/api/ask/route.ts` — `runtime = "nodejs"`, streams from Claude (`claude-haiku-4-5`) via the Vercel AI SDK (`@ai-sdk/anthropic`).
- `lib/docs-retrieval.ts` — dependency-free keyword-overlap retrieval over the raw `.mdx` files on disk (no vector DB; ~160 short docs). It reads source files because `source.getPages()` bodies are compiled React components, not text. This is why `next.config.mjs` sets `outputFileTracingIncludes` for `/api/ask` (and `outputFileTracingRoot` at the monorepo root) — otherwise Vercel won't bundle `content/` into the function and the assistant loses its grounding in production.
- `lib/rate-limit.ts` — abuse/cost protection: per-IP sliding window + a global daily cap, backed by Upstash Redis, with an in-memory per-instance fallback when Upstash env vars are absent (dev). The route also enforces a same-origin check.

### Config & infra you'll touch
- `lib/site-url.ts` — single source for the canonical origin. **Fails fast** on a Vercel *production* build if `NEXT_PUBLIC_SITE_URL` is unset (local/CI builds fall back to `https://docs.vinr.com`). Don't reintroduce inline `NEXT_PUBLIC_SITE_URL` reads elsewhere.
- `next.config.mjs` — security headers + a pragmatic (non-nonce) CSP using `'unsafe-inline'`; wraps the build with `withSentryConfig`. Source-map upload only runs when `SENTRY_*` env vars are set.
- Sentry: `instrumentation.ts` + `sentry.{client,server,edge}.config.ts`. No-op when DSN unset.
- Env vars: see `.env.example`. Only `ANTHROPIC_API_KEY` is needed to run the Ask feature locally; everything else has safe dev fallbacks.

## Site structure as of 2026-11-29 (read this first)

The site follows the structure of docs.stripe.com: a docs home, four product **tabs** in the header, each
with its own sidebar and landing page, and the API reference as a separate app entered from the top right.
(Revenue and Platforms tabs were removed on 2026-11-29 when their content was parked.)

| Tab | Top-level folder(s) under `content/docs` |
|---|---|
| Get started | `get-started` |
| Payments | `payments` (online, in-person, payment methods, 3-D Secure, scenarios, operations) |
| Operations | `operations` (money, risk, disputes, compliance) |
| Developer resources | `developers` |
| API reference | `api-reference` (rendered at `/api-reference`, not in the docs sidebar) |

- The tabs are `NAV_GROUPS` in `lib/nav-taxonomy.ts`; each names the folders it owns (`sections`).
  `app/docs/layout.tsx` scopes the sidebar to the active tab. Adding a top-level folder means updating
  `NAV_GROUPS`, `CategoryEnum` (`lib/schema.ts`), `CATEGORIES` (`lib/taxonomy.ts`) and `content/docs/meta.json`.
- **One home per topic.** Before adding a page, check the topic does not already have one.
- **Statuses:** `verified` (no label), `confirmed` (small "Confirmed" label; business confirmed, engineering
  details pending). Unverified pages are not published: they live in `notes/parked/` and return when
  confirmed. The developer questionnaire pages are in `notes/verification/`.
- **Page patterns:** frontmatter `pageType` = `landing | quickstart | guide | concept | reference`;
  `scripts/check-page-patterns.mjs` (part of `pnpm check-links`) fails a page that breaks its pattern.
- **Old URLs:** `lib/restructure-redirects.json` maps every pre-restructure URL to its new one. It feeds the
  redirects in `next.config.mjs`, the API-reference generator and the docs.vinr.com importer
  (`scripts/restructure-links.mjs`), so content imported from docs.vinr.com lands in the new folders with
  its links rewritten. docs.vinr.com itself still uses the old paths.
- `<ApiExample>` renders into the code rail in the API reference and inline on guide pages
  (`app/components/inline-example.tsx`), so a page can live on either side.
- **Scope rule (2026-11-29):** publish only what docs.vinr.com documents, plus the operations and compliance
  pages written from the business's questionnaire answers. Billing, engagement, platforms, plugins and the
  in-person extras (Tap to Pay, DCC, surcharging, offline, split tender, end of day) are parked in
  `notes/parked/2026-11-29-not-on-docs-vinr/`; local payment methods in `notes/parked/2026-11-29-not-offered/`.
- **Code samples on guides:** `scripts/guide-samples.mjs` turns every single cURL example into six-language
  tabs (cURL, Node.js, Python, PHP, Java, .NET; `groupId="language"`). Re-run it after importing pages.
- **Diagrams:** `<SequenceDiagram>` (`app/components/sequence-diagram.tsx`); the eight core flows are added by
  `scripts/add-flow-diagrams.py`.
- **API reference ↔ guides:** the generator adds a "Guide:" line under each operation from the guides that link
  to it; keep linking guides to `/api-reference/<page>#<operation-anchor>`.
- **Readability:** `scripts/readability.py` reports sentence length; target ≤ 18 words average and < 10% over 30.
- **Viewing locally:** the dev server compiles slowly and can run out of memory on code-heavy pages. To look at
  the site, build (`NEXT_PUBLIC_SITE_URL=https://docs.vinr.com pnpm build`) and run `pnpm -C apps/docs start -p 3000`.
- **AI tools (2026-12-03):** `app/api/mcp/route.ts` is a read-only MCP server (Streamable HTTP, stateless, JSON
  responses) over `lib/docs-search.ts` (keyword index of every page's Markdown, no API key needed);
  `app/llms-full.txt/route.ts` serves every page in one file. Documented on `developers/documentation-tools`.
- **Placeholders:** don't publish "VINR is confirming…", "will be published", "to be published". Leave the fact out
  until it is answered; record what is pending in `notes/verification/round2-stripe-drafts/applied-and-held-back.json`.
- `scripts/check-anchors.py` checks every `#anchor` link resolves to a heading (Fumadocs slugs drop apostrophes).
- Scripts behind the restructure: `plan-restructure.py` (the map), `apply-restructure.py` (the move, run once),
  `restructure-new-pages.py` (landing pages and quickstarts).

## Content pipeline as of 2026-10 (read this first)

The site now holds two kinds of content, distinguished by the `status` frontmatter field:

- **Verified** (`status: verified`, or any page under `api-reference/`): backed by docs.vinr.com or the four
  real OpenAPI documents in `apps/docs/openapi/` (`payments`, `checkout`, `transactions`, `in-person`).
  Folders: `get-started`, `online-payments`, `payment-scenarios`, `after-the-payment`, `results`,
  `in-person`, `go-live`, `changelog`, `api-reference`, `verification`. URLs mirror docs.vinr.com.
- **Unverified** (`status: unverified` + `questions: [...]`): the original Stripe/Adyen parity content
  (`payments`, `billing`, `engagement`, `platforms`, `operations`, `compliance`, `industries-and-markets`,
  `integration`, `guides`, `getting-started`, `troubleshooting`). Renders a yellow banner
  (`app/components/verification-banner.tsx`) and a sidebar *Pending* badge (`lib/status-nav.tsx`).
  Promote a page by writing it against real answers, setting `status: verified` and removing `questions`.

Scripts (`apps/docs/scripts/`, run from `apps/docs`):
- `generate-api-reference.mjs` + `api-reference.config.mjs` — generate the Stripe-style API reference
  (`content/docs/api-reference/*.mdx`, `meta.json`) from the OpenAPI documents and write `lib/api-op-map.json`
  (old docs.vinr.com operation URLs → new anchors, consumed by `next.config.mjs` redirects). Hand-written
  core pages are listed in `HANDWRITTEN` and never overwritten. **Never hand-edit a page with `generated: true`.**
- `import-verified-docs.mjs <md-dir> <llms.txt>` — import a docs.vinr.com Markdown mirror into `content/docs`.
- `mark-unverified.mjs` — stamp extended pages (idempotent).
- `export-questionnaire.mjs` / `build-questionnaire-xlsx.py` — export the developer questionnaire
  (`content/docs/verification/questions-*.mdx`) to `QUESTIONS-FOR-DEVELOPERS.md/.json/.xlsx` at the repo root.
- `generate-llms-txt.mjs` — rebuild `public/llms.txt`.
- Round 2 (2026-10): `build-round2-questions.py` builds `QUESTIONS-ROUND-2.md/.xlsx` from the round-1 answers;
  `build-round2-page.py` renders the same questions as a fill-in web page (claude.ai artifact);
  `record-round2-answers.py <answered.xlsx> <QUESTIONS-ROUND-2.md> content/docs/verification <date>` records the
  returned answers (Markdown, `QUESTIONS-ROUND-2-answers.json`, "Round 2" lines on the verification pages);
  `build-round2-engineering.py` turns the questions the business routed onward into `QUESTIONS-ROUND-2-ENGINEERING.xlsx`,
  one sheet per owner.

API-reference MDX components: `<Endpoint method path auth />` and `<EndpointList base>` (in
`app/api-reference/_components/endpoint.tsx`) alongside the existing `<ApiExample>` and `<Attributes>`.
The right rail shows plain-HTTP samples in six languages — VINR has no server SDKs; only `@vinr/elements`.

**Dev and build run on webpack** (`next dev --webpack`, `next build --webpack`): Next 16 defaults to
Turbopack, which cannot load fumadocs-mdx's webpack loader here.

## Conventions
- Path alias `@/*` maps to `apps/docs/*`.
- Use markdown link syntax for code references in chat (per IDE setup), and prefer `source.getPages()`/the taxonomy modules over re-deriving content paths.
- Code highlighting themes are `github-light`/`github-dark` (`source.config.ts`).
