"""
Apply the Stripe-style restructure planned by plan-restructure.py.

    python -I -X utf8 scripts/apply-restructure.py <RESTRUCTURE-MAP.json>

Run from apps/docs. It
  * moves every page to its new path (parked / merged / internal pages go to notes/),
  * splits the six API concept pages into a guide (developers/) and a short reference entry,
  * regenerates meta.json for every folder (order taken from the old sidebars),
  * rewrites internal /docs links in content, app/ and lib/ with the same map,
  * writes lib/restructure-redirects.json (old URL -> new URL) for next.config.mjs,
    the API-reference generator and the docs.vinr.com importer.
"""
import json
import os
import re
import shutil
import sys

MAP = json.load(open(sys.argv[1], encoding="utf-8"))
DOCS = os.path.join("content", "docs")
NOTES = os.path.join("..", "..", "notes")
pages, new_pages = MAP["pages"], MAP["new_pages"]

# Where links to a parked page should point. Longest prefix wins.
PARK_TARGETS = {
    "getting-started": "get-started", "getting-started/authentication": "developers/api-keys",
    "getting-started/test-mode": "developers/testing", "getting-started/go-live-checklist": "get-started/go-live/checklist",
    "getting-started/account-setup": "get-started/account", "getting-started/quick-start": "get-started/quickstarts",
    "integration": "get-started/choose-integration", "integration/checkout": "payments/checkout",
    "integration/elements": "payments/elements", "integration/webhooks": "developers/callbacks",
    "integration/testing": "developers/testing", "integration/advanced-flow": "payments/direct-api",
    "payments/payment-operations": "payments/operations", "payments/payment-operations/refund": "payments/operations/refunds",
    "payments/payment-operations/capture": "payments/scenarios/capture", "payments/payment-operations/cancel": "payments/operations/cancel-and-reverse",
    "payments/payment-operations/reverse": "payments/operations/cancel-and-reverse", "payments/payment-operations/declines": "payments/operations/declines",
    "payments/payment-operations/authorization-adjustment": "payments/scenarios/adjust-authorization",
    "payments/payment-operations/compliance-and-security": "operations/compliance",
    "payments/in-person": "payments/in-person", "payments/in-person/terminals": "payments/in-person/terminals",
    "payments/in-person/cloud-api": "payments/in-person/cloud-pos", "payments/in-person/local-api": "payments/in-person/local",
    "payments/in-person/ecr-integration": "payments/in-person/local", "payments/in-person/terminal-management": "payments/in-person/setup",
    "payments/in-person/tipping": "payments/in-person/cloud-pos/tips", "payments/in-person/go-live": "get-started/go-live/checklist",
    "payments/payment-methods": "payments/payment-methods", "payments/advanced-integrations": "payments/direct-api",
    "payments/3d-secure": "payments/3d-secure", "payments/tokenization": "payments/scenarios/save-a-card",
    "payments/webhooks": "developers/callbacks", "payments": "payments", "guides": "get-started/use-cases",
    "operations/reconciliation": "operations/reports", "operations": "operations",
    "verification": "",
}


def norm(rel):
    return re.sub(r"(^|/)index$", "", rel)


def park_target(old):
    keys = [k for k in PARK_TARGETS if old == k or old.startswith(k + "/")]
    return PARK_TARGETS[max(keys, key=len)] if keys else ""


# ------------------------------------------------------------ url map
all_new = {p["new"] for p in pages if p["new"] is not None and not p["new"].startswith("API:") and p["action"] != "merge"}
all_new |= {n["url"] for n in new_pages}


def is_folder(new):
    return new == "" or any(u.startswith(new + "/") for u in all_new)


def new_file(new):
    return os.path.join(DOCS, *(new.split("/") if new else []), "index.mdx") if is_folder(new) else os.path.join(DOCS, *new.split("/")) + ".mdx"


url_map = {}   # "/docs/old" -> "/docs/new" or "/api-reference/x"
for p in pages:
    old_url = "/docs/" + norm(p["old"]) if norm(p["old"]) else "/docs"
    if p["old"].startswith("api-reference/") and p["action"] != "split" and (p["new"] or "").startswith("API:"):
        continue
    if p["new"] is None:
        t = park_target(norm(p["old"]))
        url_map[old_url] = "/docs/" + t if t else "/docs"
    elif p["new"].startswith("API:"):
        continue
    else:
        url_map[old_url] = "/docs/" + p["new"] if p["new"] else "/docs"
# api-reference pages that moved out
for p in pages:
    if p["old"].startswith("api-reference/") and p["new"] and not p["new"].startswith("API:") and p["action"] != "split":
        url_map["/api-reference/" + p["old"][len("api-reference/"):]] = "/docs/" + p["new"]
url_map = {k: v for k, v in url_map.items() if k != v}

# ------------------------------------------------------------ old sidebar order
old_order = {}
for d, _, fs in os.walk(DOCS):
    if "meta.json" in fs:
        m = json.load(open(os.path.join(d, "meta.json"), encoding="utf-8"))
        rel = os.path.relpath(d, DOCS).replace(os.sep, "/")
        rel = "" if rel == "." else rel
        for i, s in enumerate(x for x in m.get("pages", []) if not x.startswith("---") and x != "index" and x != "..."):
            old_order[(rel + "/" + s).strip("/")] = i
titles = {p["old"]: p["title"] for p in pages}

# ------------------------------------------------------------ move files
moves = []
for p in pages:
    src = os.path.join(DOCS, *p["old"].split("/")) + ".mdx"
    if p["action"] == "park":
        dst = os.path.join(NOTES, "parked", *p["old"].split("/")) + ".mdx"
    elif p["action"] == "internal":
        dst = os.path.join(NOTES, "verification", os.path.basename(src))
    elif p["action"] == "merge":
        dst = os.path.join(NOTES, "merged", *p["old"].split("/")) + ".mdx"
    elif p["new"].startswith("API:"):
        continue
    elif p["action"] == "split":
        dst = new_file(p["new"])
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copyfile(src, dst)
        # short reference entry: frontmatter + everything before the third H2, plus a pointer
        text = open(src, encoding="utf-8").read()
        m = re.match(r"^(---\n[\s\S]*?\n---\n)([\s\S]*)$", text)
        fm, body = m.group(1), m.group(2)
        heads = [h.start() for h in re.finditer(r"^## ", body, re.M)]
        short = body[: heads[2]] if len(heads) > 2 else body
        short = short.rstrip() + f"\n\n## Full guide\n\nThe complete guide, with every case and example, is in Developer resources: [{p['title']}](/docs/{p['new']}).\n"
        open(src, "w", encoding="utf-8").write(fm + short)
        p["_dst"] = dst
        continue
    else:
        dst = new_file(p["new"])
    moves.append((src, dst, p))

tmp = os.path.join("content", "_restructure_tmp")
shutil.rmtree(tmp, ignore_errors=True)
for i, (src, dst, p) in enumerate(moves):          # two-phase move so paths can swap safely
    t = os.path.join(tmp, f"{i}.mdx")
    os.makedirs(tmp, exist_ok=True)
    shutil.move(src, t)
for i, (src, dst, p) in enumerate(moves):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.move(os.path.join(tmp, f"{i}.mdx"), dst)
    p["_dst"] = dst
shutil.rmtree(tmp, ignore_errors=True)

# remove old meta.json files and empty folders (api-reference keeps its own)
for d, ds, fs in os.walk(DOCS, topdown=False):
    rel = os.path.relpath(d, DOCS).replace(os.sep, "/")
    if rel.startswith("api-reference"):
        continue
    if "meta.json" in fs:
        os.remove(os.path.join(d, "meta.json"))
    if d != DOCS and not os.listdir(d):
        os.rmdir(d)

# ------------------------------------------------------------ rewrite links
link_rx = re.compile(r"(/docs(?:/[A-Za-z0-9._~-]+)*|/api-reference/[A-Za-z0-9-]+)(?=[#?)\"'\s`<]|$)")


def remap(text):
    def sub(m):
        u = m.group(1).rstrip("/")
        return url_map.get(u, m.group(1))
    return link_rx.sub(sub, text)


changed = 0
for base, exts in ((DOCS, (".mdx",)), ("app", (".tsx", ".ts")), ("lib", (".ts", ".tsx")), ("scripts", ("api-reference.config.mjs",))):
    for d, _, fs in os.walk(base):
        if ".source" in d or "node_modules" in d:
            continue
        for f in fs:
            if not f.endswith(exts):
                continue
            path = os.path.join(d, f)
            s = open(path, encoding="utf-8").read()
            t = remap(s)
            if t != s:
                open(path, "w", encoding="utf-8").write(t)
                changed += 1

# ------------------------------------------------------------ meta.json per folder
TITLE = {
    "get-started": "Get started", "payments": "Payments", "billing": "Billing", "engagement": "Customer engagement",
    "platforms": "Platforms", "operations": "Operations", "developers": "Developer resources",
    "payments/online": "Online payments", "payments/checkout": "Checkout", "payments/payment-links": "Payment links",
    "payments/elements": "Elements", "payments/direct-api": "Direct API", "payments/in-person": "In-person payments",
    "payments/in-person/cloud-pos": "Cloud POS", "payments/in-person/setup": "Set up terminals",
    "payments/payment-methods": "Payment methods", "payments/3d-secure": "3-D Secure", "payments/scenarios": "Payment scenarios",
    "payments/operations": "Payment operations", "payments/plugins": "Plugins", "operations/compliance": "Compliance",
    "operations/risk": "Risk and disputes", "operations/reports": "Reports", "developers/response-codes": "Response codes",
    "developers/sdks": "SDKs and libraries", "get-started/quickstarts": "Quickstarts", "get-started/use-cases": "Use cases",
    "get-started/go-live": "Go live", "get-started/industries": "Industries",
}
origin = {p["new"]: p["old"] for p in pages if p.get("new") and p["action"] not in ("merge", "park", "internal")}
folders = {}
for u in sorted(all_new):
    if not u:
        continue
    parent = u.rsplit("/", 1)[0] if "/" in u else ""
    folders.setdefault(parent, []).append(u)
    parts = u.split("/")
    for i in range(1, len(parts)):                      # ancestors that have no page of their own
        anc = "/".join(parts[:i])
        par = "/".join(parts[: i - 1])
        if anc not in folders.get(par, []):
            folders.setdefault(par, []).append(anc)
for parent, kids in folders.items():
    if parent == "":
        continue
    def key(u):
        o = origin.get(u)
        return (0, old_order.get(norm(o), 500), u) if o else (1, 0, u)
    kids = sorted(set(kids), key=key)
    d = os.path.join(DOCS, *parent.split("/"))
    os.makedirs(d, exist_ok=True)
    title = TITLE.get(parent) or titles.get(origin.get(parent, ""), "") or parent.split("/")[-1].replace("-", " ").capitalize()
    json.dump({"title": title, "pages": [k.split("/")[-1] for k in kids]},
              open(os.path.join(d, "meta.json"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)

json.dump({"root": True, "title": "VINR Docs",
           "pages": ["index", "get-started", "payments", "billing", "engagement", "platforms", "operations", "developers", "support"]},
          open(os.path.join(DOCS, "meta.json"), "w", encoding="utf-8"), indent=2)

json.dump(dict(sorted(url_map.items())), open(os.path.join("lib", "restructure-redirects.json"), "w", encoding="utf-8"), indent=1)
missing = [n["url"] for n in new_pages if not os.path.exists(new_file(n["url"]))]
json.dump({"new_pages_to_write": [{"url": u, "file": new_file(u).replace(os.sep, "/")} for u in missing]},
          open(os.path.join("lib", "restructure-todo.json"), "w", encoding="utf-8"), indent=1)
print(f"moved {len(moves)} files, rewrote links in {changed} files, {len(url_map)} redirects, {len(folders)} folders with meta.json")
print("new pages still to write:", len(missing))
for u in missing:
    print("  ", new_file(u).replace(os.sep, "/"))
