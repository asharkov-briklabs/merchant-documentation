"""
Check that every in-page link (/docs/...#anchor, /api-reference/...#anchor, #anchor) points at a heading
that exists on the target page. Headings are slugged the way Fumadocs does (github-slugger).

    python -I -X utf8 scripts/check-anchors.py      (run from apps/docs)
"""
import os
import re
import sys

D = os.path.join("content", "docs")
FENCE = re.compile(r"```[\s\S]*?```")


def slug(h):
    h = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", h.replace("`", ""))
    h = re.sub(r"[^\w\- ]", "", h.strip().lower())
    return h.replace(" ", "-")


pages = {}
for d, _, fs in os.walk(D):
    for f in fs:
        if not f.endswith(".mdx"):
            continue
        p = os.path.join(d, f)
        text = open(p, encoding="utf-8").read()
        body = FENCE.sub("", text)
        rel = os.path.relpath(p, D).replace(os.sep, "/")[:-4]
        rel = re.sub(r"(^|/)index$", "", rel)
        url = ("/" + rel) if rel.startswith("api-reference") else ("/docs/" + rel).rstrip("/")
        heads = {slug(m) for m in re.findall(r"^#{1,6} (.+?)\s*$", body, re.M)}
        heads |= set(re.findall(r'id="([\w-]+)"', body))
        # repeated headings get -1, -2 … suffixes
        for h in list(heads):
            heads |= {f"{h}-{i}" for i in range(1, 6)}
        pages[url] = (heads, p, body)

bad = 0
for url, (heads, p, body) in pages.items():
    for tgt, anc in re.findall(r"(/(?:docs|api-reference)[^)#\s\"'`]*)#([\w-]+)", body):
        t = tgt.rstrip("/")
        if t in pages and anc not in pages[t][0]:
            bad += 1
            print(os.path.relpath(p, D), "->", f"{t}#{anc}")
    for anc in re.findall(r"\]\(#([\w-]+)\)", body):
        if anc not in heads:
            bad += 1
            print(os.path.relpath(p, D), "->", f"#{anc}")
print("broken anchors:", bad)
sys.exit(1 if bad else 0)
