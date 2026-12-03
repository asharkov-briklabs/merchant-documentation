import * as PageTree from "fumadocs-core/page-tree";
import type { ReactNode } from "react";

/**
 * Sidebar badges for pages whose content is not fully verified against the
 * real product. We badge, never hide: the page stays reachable so product and
 * developers can review it.
 *
 * - "Pending"   → frontmatter `status: unverified` (parity content, unconfirmed)
 * - "Confirmed" → frontmatter `status: confirmed` (product said yes; engineering
 *                 details still to be checked)
 */
export type PageStatus = "unverified" | "confirmed";

function Badge({ status }: { status: PageStatus }) {
  if (status === "confirmed") {
    return (
      <span
        className="ms-2 rounded border border-blue-500/50 px-1 py-px text-[10px] font-medium uppercase leading-none tracking-wide text-blue-500"
        title="Available on VINR; exact details are being finalised"
      >
        Confirmed
      </span>
    );
  }
  return (
    <span
      className="ms-2 rounded border border-yellow/50 px-1 py-px text-[10px] font-medium uppercase leading-none tracking-wide text-yellow"
      title="Pending product verification — see the developer questionnaire"
    >
      Pending
    </span>
  );
}

function withBadge(name: ReactNode, status: PageStatus): ReactNode {
  return (
    <span key="status-badge" className="inline-flex items-center">
      {name}
      <Badge status={status} />
    </span>
  );
}

/** Return a NEW tree with a status badge on every page whose URL is in `statuses`. */
export function decorateStatusTree(tree: PageTree.Root, statuses: Map<string, PageStatus>): PageTree.Root {
  return { ...tree, children: tree.children.map((n) => decorateNode(n, statuses)) };
}

function decorateNode(node: PageTree.Node, statuses: Map<string, PageStatus>): PageTree.Node {
  if (node.type === "page") {
    const s = statuses.get(node.url);
    return s ? { ...node, name: withBadge(node.name, s) } : node;
  }
  if (node.type === "folder") {
    const s = node.index ? statuses.get(node.index.url) : undefined;
    return {
      ...node,
      name: s ? withBadge(node.name, s) : node.name,
      children: node.children.map((c) => decorateNode(c, statuses)),
    };
  }
  return node;
}
