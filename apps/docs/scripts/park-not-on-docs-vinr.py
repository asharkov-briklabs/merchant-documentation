"""
Park every product area that docs.vinr.com does not document (decision of 2026-11-29:
"VINR has what is shown on docs.vinr.com; use only those").

    python -I -X utf8 scripts/park-not-on-docs-vinr.py      (run from apps/docs)

Moves the pages to notes/parked/2026-11-29-not-on-docs-vinr/, removes them from the
sidebars, and adds redirects (old URL -> the nearest live page) to
lib/restructure-redirects.json. Nothing is deleted.
"""
import io
import json
import os
import re
import shutil

DOCS = os.path.join("content", "docs")
DEST = os.path.join("..", "..", "notes", "parked", "2026-11-29-not-on-docs-vinr")

# path (folder or page, relative to content/docs, no .mdx) -> where its old URLs should land
PARK = {
    "billing": "/docs/payments",
    "engagement": "/docs/payments",
    "platforms": "/docs/payments",
    "payments/plugins": "/docs/payments/checkout",
    "get-started/use-cases": "/docs/get-started",
    "get-started/industries": "/docs/get-started/markets",
    "payments/in-person/dcc": "/docs/payments/in-person",
    "payments/in-person/offline-payments": "/docs/payments/in-person",
    "payments/in-person/split-tender": "/docs/payments/in-person",
    "payments/in-person/surcharge": "/docs/payments/in-person",
    "payments/in-person/tap-to-pay": "/docs/payments/in-person/terminals",
    "payments/in-person/end-of-day": "/docs/payments/in-person",
    "payments/in-person/advanced": "/docs/payments/in-person",
    "payments/donations": "/docs/payments/checkout",
    "payments/online-tipping": "/docs/payments/checkout",
    "payments/surcharging": "/docs/payments",
    "payments/agentic-commerce": "/docs/payments",
    "payments/elements/express-checkout": "/docs/payments/elements",
    "payments/3d-secure/authenticate-only": "/docs/payments/3d-secure/own-3ds",
    "payments/payment-methods/cards/co-badged-cards": "/docs/payments/payment-methods/cards/supported-brands",
    "operations/reports/analytics": "/docs/operations/reports",
}


def url(rel):
    return "/docs/" + re.sub(r"(^|/)index$", "", rel).strip("/")


redirects = json.load(io.open(os.path.join("lib", "restructure-redirects.json"), encoding="utf-8"))
moved = 0
new_redirects = {}
for rel, target in PARK.items():
    src_dir = os.path.join(DOCS, *rel.split("/"))
    src_file = src_dir + ".mdx"
    if os.path.isdir(src_dir):
        for d, _, fs in os.walk(src_dir):
            for f in fs:
                if f.endswith(".mdx"):
                    r = os.path.relpath(os.path.join(d, f), DOCS).replace(os.sep, "/")[:-4]
                    new_redirects[url(r)] = target
        dst = os.path.join(DEST, *rel.split("/"))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copytree(src_dir, dst, dirs_exist_ok=True)
        shutil.rmtree(src_dir)
        moved += 1
    elif os.path.isfile(src_file):
        new_redirects[url(rel)] = target
        dst = os.path.join(DEST, *rel.split("/")) + ".mdx"
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.move(src_file, dst)
        moved += 1
    else:
        print("not found:", rel)

# redirect old URLs that pointed into a parked area
for k, v in list(redirects.items()):
    base = v.split("#")[0]
    for gone, target in new_redirects.items():
        if base == gone or base.startswith(gone + "/"):
            redirects[k] = target
redirects.update(new_redirects)
json.dump(dict(sorted(redirects.items())), io.open(os.path.join("lib", "restructure-redirects.json"), "w", encoding="utf-8"), indent=1)

# drop parked entries from every meta.json
for d, _, fs in os.walk(DOCS):
    if "meta.json" not in fs:
        continue
    p = os.path.join(d, "meta.json")
    m = json.load(io.open(p, encoding="utf-8"))
    rel_dir = os.path.relpath(d, DOCS).replace(os.sep, "/")
    rel_dir = "" if rel_dir == "." else rel_dir
    keep = []
    for x in m.get("pages", []):
        if x.startswith("---") or x == "...":
            keep.append(x)
            continue
        full = (rel_dir + "/" + x).strip("/")
        if os.path.exists(os.path.join(DOCS, *full.split("/")) + ".mdx") or os.path.isdir(os.path.join(DOCS, *full.split("/"))):
            keep.append(x)
    # drop separators left with nothing under them
    cleaned = []
    for i, x in enumerate(keep):
        if x.startswith("---") and (i + 1 == len(keep) or keep[i + 1].startswith("---")):
            continue
        cleaned.append(x)
    if cleaned != m.get("pages"):
        m["pages"] = cleaned
        json.dump(m, io.open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)

print(f"parked {moved} areas, {len(new_redirects)} pages; redirects now {len(redirects)}")
