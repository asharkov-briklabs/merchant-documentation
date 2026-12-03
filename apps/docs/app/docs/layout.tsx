import { source } from "@/lib/source";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactNode } from "react";
import { getTranslations } from "@/lib/translations";
import { decorateEnterpriseTree } from "@/lib/enterprise-nav";
import { decorateStatusTree } from "@/lib/status-nav";
import { getSectionSlug, scopeTreeToSection, flattenFolderByRef } from "@/lib/drilldown-tree";
import { SiteNav } from "../components/site-nav";
import { SidebarBridgeProvider, SidebarBridgeSetter } from "../components/sidebar-bridge";
import { headers } from "next/headers";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type * as PageTree from "fumadocs-core/page-tree";
import { NAV_GROUPS } from "@/lib/nav-taxonomy";

// ---------------------------------------------------------------------------
// Module-level: computed once at server startup, shared across all requests.
// The decorated tree and per-section scoped trees only change on deploy, so
// rebuilding them per-request is wasteful. This layout is forced dynamic by
// headers() (needed to read x-pathname for sidebar scoping — layouts cannot
// receive child-segment params in Next.js App Router). Hoisting here reduces
// per-request work to: headers() + Map.get().
// ---------------------------------------------------------------------------
const _enterpriseUrls = new Set(
  source.getPages().filter((p) => p.data.enterprise).map((p) => p.url),
);
const _pageStatuses = new Map(
  source
    .getPages()
    .filter((p) => p.data.status === "unverified" || p.data.status === "confirmed")
    .map((p) => [p.url, p.data.status as "unverified" | "confirmed"] as const),
);
const _decoratedTree = flattenFolderByRef(
  decorateStatusTree(decorateEnterpriseTree(source.pageTree, _enterpriseUrls), _pageStatuses),
  "payments/payment-methods",
);

// One sidebar per header tab. A tab owns one or more top-level folders
// (lib/nav-taxonomy.ts); a tab that owns several folders shows them as
// groups in the same sidebar.
type SectionEntry = { label: string; tree: PageTree.Root };
const _foldersBySlug = new Map<string, PageTree.Folder>();
for (const node of _decoratedTree.children) {
  if (node.type === "folder" && node.index?.url) {
    const slug = node.index.url.split("/")[2];
    if (slug) _foldersBySlug.set(slug, node as PageTree.Folder);
  }
}
const _sectionTrees = new Map<string, SectionEntry>();
for (const tab of NAV_GROUPS) {
  const folders = tab.sections.map((s) => _foldersBySlug.get(s)).filter((f): f is PageTree.Folder => !!f);
  if (!folders.length) continue;
  const tree: PageTree.Root =
    folders.length === 1
      ? scopeTreeToSection(_decoratedTree, folders[0])
      : { ..._decoratedTree, children: folders };
  // The landing page leads its own sidebar as "Overview", as on docs.stripe.com.
  if (folders.length === 1 && folders[0].index) {
    tree.children = [
      { ...folders[0].index, name: "Overview", $id: `overview:${tab.path}` },
      ...tree.children,
    ];
  }
  for (const s of tab.sections) _sectionTrees.set(s, { label: tab.label, tree });
}

export default async function Layout({ children }: { children: ReactNode }) {
  const t = getTranslations();
  const pathname = (await headers()).get("x-pathname") ?? "";

  const sectionSlug = getSectionSlug(pathname);
  const section = sectionSlug ? (_sectionTrees.get(sectionSlug) ?? null) : null;

  const sidebarBanner = section ? (
    <div key="sidebar-banner" className="px-2 pb-3">
      <Link
        href="/docs"
        className="flex items-center gap-1 text-xs text-fd-muted-foreground hover:text-fd-foreground transition-colors"
      >
        <ChevronLeft className="h-3 w-3 shrink-0" />
        All docs
      </Link>
      <p className="mt-3 px-1 text-sm font-semibold text-fd-foreground">{section.label}</p>
    </div>
  ) : null;

  return (
    <SidebarBridgeProvider>
      <SiteNav t={t} />
      <DocsLayout
        tree={section?.tree ?? _decoratedTree}
        tabs={false}
        nav={{ enabled: false }}
        searchToggle={{ enabled: false }}
        themeSwitch={{ enabled: false }}
        sidebar={{ collapsible: false, banner: sidebarBanner }}
      >
        <SidebarBridgeSetter />
        {children}
      </DocsLayout>
    </SidebarBridgeProvider>
  );
}
