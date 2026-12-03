"""
Plan the Stripe-style restructure: map every current page to its place in the
new information architecture, and write

  <out-dir>/RESTRUCTURE-MAP.json   every page: old path, new URL, tab, action, note
  <out-dir>/restructure-fragments.json   HTML fragments used by the plan page

    python -I -X utf8 scripts/plan-restructure.py content/docs <out-dir>

Nothing is moved. The map is the input for the later migration script and for
the redirect list in next.config.mjs.
"""
import html
import json
import os
import re
import sys
from collections import Counter, defaultdict

root, out_dir = sys.argv[1], sys.argv[2]

# ----------------------------------------------------------------- inventory
pages = []
for d, _, fs in os.walk(root):
    for f in fs:
        if not f.endswith(".mdx"):
            continue
        p = os.path.join(d, f)
        rel = os.path.relpath(p, root).replace(os.sep, "/")[:-4]
        text = open(p, encoding="utf-8").read()
        m = re.match(r"^---\n([\s\S]*?)\n---\n", text)
        meta = {}
        if m:
            for line in m.group(1).splitlines():
                k, _, v = line.partition(":")
                meta[k.strip()] = v.strip().strip('"')
        status = meta.get("status") or ("verified" if rel.startswith("api-reference/") else "internal")
        pages.append({"old": rel, "title": meta.get("title", rel), "status": status})

# ----------------------------------------------------------------- rules
# (pattern, target, action, note). First match wins. In the target, \1.. refer to groups;
# "PARK" parks the page; a target starting with "=" is a merge into that URL.
E = []  # explicit and prefix rules, in order


def rule(pattern, target, action="move", note=""):
    E.append((re.compile("^" + pattern + "$"), target, action, note))


# Get started
rule(r"index", "", "rewrite", "New docs home: browse by product, like docs.stripe.com")
rule(r"get-started/index", "get-started", "rewrite", "Becomes the Get started landing page")
rule(r"get-started/testing", "developers/testing", "move", "Stripe keeps testing under Developer resources; linked from Get started")
rule(r"get-started/api-keys", "developers/api-keys", "move", "Canonical under Developer resources; linked from Get started")
rule(r"get-started/(.+)", r"get-started/\1", "keep")
rule(r"business/index", "get-started/business", "move", "Business-owner track, opened from the docs home")
rule(r"compliance/kyc-kyb", "get-started/account", "move", "Stripe: Get started > Create an account")
rule(r"go-live/index", "get-started/go-live", "move")
rule(r"go-live/checklist", "get-started/go-live/checklist", "move")
rule(r"go-live/security", "developers/security", "move", "Stripe: Developer resources > Security")
rule(r"industries-and-markets/index", "get-started/industries", "move")
rule(r"industries-and-markets/markets", "get-started/markets", "move")
rule(r"industries-and-markets/industries", "=get-started/industries", "merge", "Merge into the industries landing page")
rule(r"industries-and-markets/(.+)", r"get-started/industries/\1", "move")
rule(r"guides/index", "get-started/use-cases", "move", "Stripe: Get started > Common use cases")
rule(r"guides/(.+)", r"get-started/use-cases/\1", "move-by-status")
rule(r"getting-started/.*", "PARK", "park", "Older duplicate of the verified Get started section")

# Payments > online
rule(r"online-payments/index", "payments/online", "move")
rule(r"online-payments/hosted-checkout/payment-links", "payments/payment-links", "move", "Own product entry, like Stripe Payment Links")
rule(r"online-payments/hosted-checkout/index", "payments/checkout", "move", "Stripe name: Checkout")
rule(r"online-payments/hosted-checkout/(.+)", r"payments/checkout/\1", "move")
rule(r"online-payments/elements/index", "payments/elements", "move")
rule(r"online-payments/elements/(.+)", r"payments/elements/\1", "move")
rule(r"online-payments/direct-api/index", "payments/direct-api", "move")
rule(r"online-payments/direct-api/(.+)", r"payments/direct-api/\1", "move")
rule(r"online-payments/3ds/index", "payments/3d-secure", "move")
rule(r"online-payments/3ds/(.+)", r"payments/3d-secure/\1", "move")
rule(r"compliance/psd2-sca", "payments/3d-secure/sca", "move", "SCA rules sit with 3-D Secure, as at Stripe")
rule(r"online-payments/payment-methods/index", "payments/payment-methods", "move")
rule(r"online-payments/payment-methods/(.+)", r"payments/payment-methods/\1", "move")
rule(r"online-payments/express-checkout", "payments/elements/express-checkout", "move")
rule(r"online-payments/mobile-apps", "payments/mobile-apps", "move")
# Payments > scenarios and operations
rule(r"payment-scenarios/index", "payments/scenarios", "move", "Stripe: More payment scenarios")
rule(r"payment-scenarios/(.+)", r"payments/scenarios/\1", "move")
rule(r"after-the-payment/index", "payments/operations", "move", "Stripe: Payment operations")
rule(r"after-the-payment/(.+)", r"payments/operations/\1", "move")
rule(r"results/declines", "payments/operations/declines", "move", "Stripe keeps declines with payments")
rule(r"results/index", "=developers/errors", "merge", "Hub replaced by the Developer resources landing page")
rule(r"results/errors", "developers/errors", "move")
rule(r"results/idempotency", "developers/idempotency", "move")
rule(r"results/response-codes/index", "developers/response-codes", "move")
rule(r"results/response-codes/(.+)", r"developers/response-codes/\1", "move")
rule(r"payments/payment-operations/receipts", "payments/operations/receipts", "move")
rule(r"payments/payment-operations/currencies", "operations/currencies", "move")
rule(r"payments/payment-operations/analytics", "operations/reports/analytics", "move")
rule(r"payments/payment-operations/.*", "PARK", "park", "Unverified duplicate of Payments > Operations / Scenarios")
rule(r"payments/fraud-prevention", "operations/risk/fraud", "move", "Stripe: Risk is its own product area")
# Payments > in-person
rule(r"in-person/index", "payments/in-person", "move", "Stripe puts Terminal under Payments")
rule(r"in-person/(.+)", r"payments/in-person/\1", "move")
rule(r"payments/in-person/index", "PARK", "park", "Replaced by the verified in-person landing page")
rule(r"payments/in-person/(.+)", r"payments/in-person/\1", "move-by-status")
# Payments > methods, plugins, omnichannel, misc
rule(r"payments/payment-methods/index", "PARK", "park", "Replaced by the verified payment-methods landing page")
rule(r"payments/payment-methods/add-payment-methods/index", "PARK", "park", "Hub page; replaced by the payment-methods landing page")
rule(r"payments/payment-methods/add-payment-methods/(.+)", r"payments/payment-methods/\1", "move-by-status")
rule(r"payments/payment-methods/(.+)", r"payments/payment-methods/\1", "move-by-status")
rule(r"payments/plugins/index", "payments/plugins", "move")
rule(r"payments/plugins/(.+)", r"payments/plugins/\1", "keep")
rule(r"payments/omnichannel/index", "payments/in-person/online-and-in-store", "move")
rule(r"payments/omnichannel/pay-by-link", "payments/payment-links/in-store", "move")
rule(r"payments/omnichannel/cross-channel-loyalty", "engagement/cross-channel-loyalty", "move")
rule(r"payments/beyond-payments/index", "=payments", "merge", "Folded into the Payments landing page")
rule(r"payments/beyond-payments/(.+)", r"payments/\1", "move")
rule(r"payments/advanced-integrations/.*", "PARK", "park", "Unverified; duplicates Direct API and Scenarios")
rule(r"payments/index", "payments", "rewrite", "New Payments landing page in Stripe's layout")
rule(r"payments/(.+)", r"payments/\1", "move-by-status")
rule(r"integration/index", "=get-started/choose-integration", "merge")
rule(r"integration/.*", "PARK", "park", "Unverified duplicate of Checkout / Elements / Developer resources")

# Revenue, Platforms
rule(r"billing/(.+)", r"billing/\1", "keep")
rule(r"engagement/(.+)", r"engagement/\1", "keep")
rule(r"platforms/(.+)", r"platforms/\1", "keep")

# Operations
rule(r"operations/index", "operations", "rewrite", "Landing page in Stripe's layout")
rule(r"operations/reporting", "operations/reports", "move")
rule(r"operations/(.+)", r"operations/\1", "keep-by-status")
rule(r"compliance/index", "operations/compliance", "rewrite", "Written fresh as the compliance landing page")
rule(r"compliance/(.+)", r"operations/compliance/\1", "move")
rule(r"troubleshooting/support", "support", "move", "Top-right Support link, like Stripe")
rule(r"troubleshooting/index", "developers/troubleshooting", "move")

# Developer resources
rule(r"changelog", "developers/changelog", "move")
rule(r"api-reference/(environments|versioning|rate-limits|request-ids|pagination|tools)", r"developers/\1", "split",
     "Long form moves to Developer resources; the API reference keeps a short version, as Stripe does")
rule(r"api-reference/elements-sdk", "developers/sdks/elements", "move", "Stripe: Developer resources > SDKs")
rule(r"api-reference/(.+)", r"API:\1", "keep", "Stays in the API reference")
rule(r"verification/.*", "INTERNAL", "internal", "Questionnaire pages leave the public site; kept in notes/ and the workbooks")

TABS = [
    ("get-started", "Get started"), ("payments", "Payments"), ("billing", "Revenue"), ("engagement", "Revenue"),
    ("platforms", "Platforms"), ("operations", "Operations"), ("developers", "Developer resources"),
    ("support", "Support"), ("API:", "API reference"), ("", "Docs home"),
]


def tab_of(new):
    for prefix, name in TABS:
        if prefix and new.startswith(prefix):
            return name
    return "Docs home"


for p in pages:
    old, st = p["old"], p["status"]
    for rx, target, action, note in E:
        m = rx.match(old)
        if not m:
            continue
        if target in ("PARK", "INTERNAL"):
            p.update(new=None, action=action, note=note, tab="Parked" if target == "PARK" else "Internal")
            break
        merge = target.startswith("=")
        new = m.expand(target.lstrip("="))
        new = re.sub(r"/index$", "", new)
        act = action
        if action in ("move-by-status", "keep-by-status"):
            if st == "unverified":
                p.update(new=None, action="park", note="Unverified; returns when engineering confirms it", tab="Parked")
                break
            act = action.split("-")[0]
        if act == "keep" and new != re.sub(r"/index$", "", old) and not new.startswith("API:"):
            act = "move"
        p.update(new=new, action="merge" if merge else act, note=note, tab=tab_of(new))
        break
    else:
        p.update(new=None, action="UNMAPPED", note="", tab="?")

unmapped = [p["old"] for p in pages if p["action"] == "UNMAPPED"]
# collisions: two pages moved (not merged) to the same URL
seen = defaultdict(list)
for p in pages:
    if p["new"] is not None and p["action"] != "merge":
        seen[p["new"]].append(p["old"])
collisions = {k: v for k, v in seen.items() if len(v) > 1}
# resolve collisions deterministically: the verified page wins, the other merges into it
status_rank = {"verified": 0, "confirmed": 1, "unverified": 2, "internal": 3}
for url, olds in collisions.items():
    group = sorted((p for p in pages if p["old"] in olds), key=lambda p: (status_rank[p["status"]], len(p["old"])))
    for loser in group[1:]:
        loser["action"] = "merge"
        loser["note"] = f"Same topic as {group[0]['old']}; merge anything unique into it"

# ----------------------------------------------------------------- new pages
NEW = [
    ("get-started/quickstarts", "Get started", "Quickstarts", "One list of every quickstart, like docs.stripe.com/quickstarts"),
    ("get-started/quickstarts/checkout", "Get started", "Quickstart: hosted checkout", "From the verified Checkout guide: session, redirect, verify result"),
    ("get-started/quickstarts/elements", "Get started", "Quickstart: Elements", "From the verified Elements guide"),
    ("get-started/quickstarts/direct-api", "Get started", "Quickstart: Payments API", "From the verified Direct API guide"),
    ("get-started/quickstarts/cloud-pos", "Get started", "Quickstart: Cloud POS", "From the verified Cloud POS guide"),
    ("get-started/no-code", "Get started", "Use VINR without code", "Payment links, plugins, standalone terminals, the Dashboard"),
    ("get-started/checklist-online", "Get started", "Integration checklist: online", "Adyen-style ordered checklist, each step linked"),
    ("get-started/checklist-in-person", "Get started", "Integration checklist: in-person", "Same, for terminals"),
    ("payments/operations/disputes", "Payments", "Disputes (pointer)", "Short page linking to Operations > Disputes, where Stripe readers expect it"),
    ("operations/risk", "Operations", "Risk and disputes", "Landing page for fraud, holds and disputes"),
    ("operations/dashboard", "Operations", "Dashboard basics", "Written when the Dashboard answers arrive (Q-OPS-01/02); until then not published"),
    ("developers", "Developer resources", "Developer resources", "Landing page in Stripe's layout: essentials, versioning, tools, security"),
    ("developers/sdks", "Developer resources", "SDKs and libraries", "States plainly: Elements for the browser, plain HTTP for servers, samples in six languages"),
    ("developers/documentation-tools", "Developer resources", "Documentation tools", "llms.txt, Markdown copies, OpenAPI files, Postman, Ask"),
    ("developers/callbacks", "Developer resources", "Callbacks and events", "What VINR pushes today (POS callbacks) and what you poll (online payments)"),
    ("billing", "Revenue", "Billing landing page", "Rewritten in the landing-page pattern (the page exists; listed here for the pattern)"),
]

os.makedirs(out_dir, exist_ok=True)
json.dump({"pages": pages, "new_pages": [dict(url=u, tab=t, title=ti, note=n) for u, t, ti, n in NEW]},
          open(os.path.join(out_dir, "RESTRUCTURE-MAP.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)

# ----------------------------------------------------------------- fragments
esc = html.escape
by_action = Counter(p["action"] for p in pages)
by_tab = Counter(p["tab"] for p in pages)
tab_status = defaultdict(Counter)
for p in pages:
    tab_status[p["tab"]][p["status"]] += 1


def url(p):
    if p["new"] is None:
        return "—"
    if p["new"].startswith("API:"):
        return "/api-reference/" + p["new"][4:].replace("index", "")
    return "/docs/" + p["new"] if p["new"] else "/docs"


ACTION_LABEL = {"keep": "Keep", "move": "Move", "rewrite": "Rewrite", "merge": "Merge", "split": "Split", "park": "Park", "internal": "Internal"}
ORDER = ["Docs home", "Get started", "Payments", "Revenue", "Platforms", "Operations", "Developer resources", "Support", "API reference", "Parked", "Internal"]
tables = {}
for tab in ORDER:
    rows = sorted((p for p in pages if p["tab"] == tab), key=lambda p: (url(p), p["old"]))
    if not rows:
        continue
    body = "".join(
        f'<tr><td><code>{esc(p["old"])}</code></td><td>{esc(p["title"])}</td><td><span class="st st-{p["status"]}">{p["status"]}</span></td>'
        f'<td><span class="act act-{p["action"]}">{ACTION_LABEL.get(p["action"], p["action"])}</span></td>'
        f'<td><code>{esc(url(p))}</code></td><td class="small">{esc(p["note"])}</td></tr>' for p in rows)
    tables[tab] = (len(rows), f'<div class="tbl"><table><thead><tr><th>Today</th><th>Title</th><th>Status</th><th>Action</th><th>New URL</th><th>Note</th></tr></thead><tbody>{body}</tbody></table></div>')


# sidebar trees per tab from the mapped URLs plus new pages
def tree(tab):
    urls = {}
    for p in pages:
        if p["tab"] == tab and p["new"] is not None and p["action"] != "merge":
            urls[p["new"].replace("API:", "")] = p["status"]
    for u, t, _, _ in NEW:
        if t == tab and u not in urls:
            urls[u] = "new"
    for u in list(urls):
        parts = u.split("/")
        for i in range(1, len(parts)):
            urls.setdefault("/".join(parts[:i]), "group")
    lines = []
    for u in sorted(urls):
        depth = u.count("/")
        mark = {"new": "  ← new", "confirmed": "  (confirmed)", "verified": "", "internal": "", "group": "/"}.get(urls[u], "")
        lines.append("  " * depth + (u.split("/")[-1] or "index") + mark)
    return "\n".join(lines)


frag = {
    "counts": {"pages": len(pages), "by_action": dict(by_action), "by_tab": dict(by_tab),
               "tab_status": {k: dict(v) for k, v in tab_status.items()}, "new_pages": len(NEW),
               "redirects": sum(1 for p in pages if p["action"] in ("move", "merge", "split", "rewrite") and p["new"] is not None and url(p) != "/docs/" + re.sub(r"/index$", "", p["old"]))},
    "tables": {k: {"n": n, "html": h} for k, (n, h) in tables.items()},
    "trees": {t: tree(t) for t in ["Get started", "Payments", "Revenue", "Platforms", "Operations", "Developer resources"]},
    "new_rows": "".join(f"<tr><td><code>/docs/{esc(u)}</code></td><td>{esc(t)}</td><td>{esc(ti)}</td><td class='small'>{esc(n)}</td></tr>" for u, t, ti, n in NEW),
}
json.dump(frag, open(os.path.join(out_dir, "restructure-fragments.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("pages", len(pages), "| actions", dict(by_action))
print("tabs", dict(by_tab))
print("unmapped", unmapped)
print("collisions resolved by merge:", len(collisions))
for k, v in list(collisions.items())[:30]:
    print("  ", k, "<-", v)
print("redirects needed:", frag["counts"]["redirects"], "| new pages:", len(NEW))
