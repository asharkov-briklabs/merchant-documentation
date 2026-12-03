/**
 * The product tabs in the header (Stripe-style): one tab per area of the docs,
 * each with its own sidebar. A tab owns one or more top-level content folders
 * (`sections`); the docs layout scopes the sidebar to those folders, and the
 * tab is highlighted while the reader is inside any of them.
 *
 * `items` are the links in the tab's dropdown — a curated shortlist, not the
 * full sidebar. Every path here is validated by `pnpm check-links`.
 *
 * Keep in step with content/docs/meta.json and `CategoryEnum` (lib/schema.ts).
 */
export interface NavLink {
  path: string;
  label: string;
  description?: string;
  icon?: string;
}

export interface NavGroup {
  /** The tab's landing page. */
  path: string;
  label: string;
  /** Top-level content folders this tab owns (first path segment under /docs). */
  sections: string[];
  items: NavLink[];
  /** When true, renders as a plain link instead of a dropdown trigger. */
  noDropdown?: boolean;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    path: "/docs/get-started",
    label: "Get started",
    sections: ["get-started"],
    items: [
      { path: "/docs/get-started", label: "Overview", description: "Where to begin, by what you want to do", icon: "Rocket" },
      { path: "/docs/get-started/how-acquiring-works", label: "How VINR works", description: "The partner bank, the processor and VINR", icon: "Landmark" },
      { path: "/docs/get-started/account", label: "Create and activate your account", description: "Apply online, what is collected, who approves", icon: "BadgeCheck" },
      { path: "/docs/get-started/choose-integration", label: "Choose your integration", description: "Checkout, Elements or the Payments API", icon: "GitBranch" },
      { path: "/docs/get-started/quickstarts", label: "Quickstarts", description: "A working payment in four short guides", icon: "Zap" },
      { path: "/docs/get-started/no-code", label: "Use VINR without code", description: "Payment links and standalone terminals", icon: "MousePointerClick" },
      { path: "/docs/get-started/go-live", label: "Go live", description: "The checklist before you switch to your live key", icon: "Flag" },
      { path: "/docs/get-started/business", label: "For business owners", description: "Money, refunds, disputes and compliance without code", icon: "Briefcase" },
    ],
  },
  {
    path: "/docs/payments",
    label: "Payments",
    sections: ["payments"],
    items: [
      { path: "/docs/payments", label: "Overview", description: "Every way to take a payment with VINR", icon: "CreditCard" },
      { path: "/docs/payments/checkout", label: "Checkout", description: "A VINR-hosted payment page, two server calls", icon: "Globe" },
      { path: "/docs/payments/payment-links", label: "Payment links", description: "Share a link or a QR code; no code needed", icon: "Link" },
      { path: "/docs/payments/elements", label: "Elements", description: "Card fields in your own page", icon: "Blocks" },
      { path: "/docs/payments/direct-api", label: "Direct API", description: "Send card or token data from your server", icon: "Code2" },
      { path: "/docs/payments/in-person", label: "In-person payments", description: "Terminals, Cloud POS, local integration", icon: "Store" },
      { path: "/docs/payments/payment-methods", label: "Payment methods", description: "Cards, Apple Pay, Google Pay, Click to Pay", icon: "Wallet" },
      { path: "/docs/payments/3d-secure", label: "3-D Secure", description: "Challenges, exemptions and SCA", icon: "ShieldCheck" },
      { path: "/docs/payments/scenarios", label: "Payment scenarios", description: "Capture later, save a card, recurring", icon: "Repeat" },
      { path: "/docs/payments/operations", label: "Payment operations", description: "Find, cancel, reverse, refund, declines", icon: "RotateCcw" },
    ],
  },
  {
    path: "/docs/operations",
    label: "Operations",
    sections: ["operations"],
    items: [
      { path: "/docs/operations", label: "Overview", description: "Running your account day to day", icon: "Activity" },
      { path: "/docs/operations/balances", label: "Settlement and payouts", description: "Pending, settled, paid out", icon: "Landmark" },
      { path: "/docs/operations/reports", label: "Reports", description: "Transactions, settlement, fees, chargebacks", icon: "FileBarChart2" },
      { path: "/docs/operations/disputes", label: "Disputes and chargebacks", description: "Lifecycle, deadlines, evidence", icon: "MessageSquareWarning" },
      { path: "/docs/operations/risk/fraud", label: "Fraud and risk", description: "Screening, holds and the review queue", icon: "ShieldAlert" },
      { path: "/docs/operations/compliance", label: "Compliance", description: "PCI DSS, fiscal, privacy, AML, legal", icon: "ShieldCheck" },
    ],
  },
  {
    path: "/docs/developers",
    label: "Developer resources",
    sections: ["developers"],
    items: [
      { path: "/docs/developers", label: "Overview", description: "Everything about building on VINR", icon: "Wrench" },
      { path: "/docs/developers/api-keys", label: "API keys", description: "Authenticate, roles, environments", icon: "KeyRound" },
      { path: "/docs/developers/testing", label: "Testing", description: "Test cards and scenarios", icon: "FlaskConical" },
      { path: "/docs/developers/errors", label: "Errors", description: "Error responses and how to handle them", icon: "CircleAlert" },
      { path: "/docs/developers/response-codes", label: "Response codes", description: "Every result code and what to do", icon: "ListChecks" },
      { path: "/docs/developers/sdks", label: "SDKs and libraries", description: "Elements for the browser; HTTP samples in six languages", icon: "Package" },
      { path: "/docs/developers/tools", label: "Developer tools", description: "OpenAPI files and the Postman collection", icon: "Hammer" },
      { path: "/docs/developers/documentation-tools", label: "Build with AI tools", description: "MCP server, llms.txt and Markdown pages for AI assistants", icon: "Sparkles" },
      { path: "/docs/developers/changelog", label: "Changelog", description: "API and documentation changes", icon: "History" },
    ],
  },
];

/** The tab that owns a pathname, or null (home, API reference, support). */
export function tabForPath(pathname: string): NavGroup | null {
  const seg = pathname.match(/^\/docs\/([^/]+)/)?.[1];
  return seg ? (NAV_GROUPS.find((g) => g.sections.includes(seg)) ?? null) : null;
}
