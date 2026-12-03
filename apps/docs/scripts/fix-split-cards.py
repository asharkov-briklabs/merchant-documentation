"""
Repair "Next steps" / "Related" card blocks whose description was cut at a line break by
the original import: the card holds the first half of the sentence and the rest sits as
stray indented text after </Cards>, sometimes followed by "- [Title](href) — desc" bullets
that also belong in the block.

    python -I -X utf8 scripts/fix-split-cards.py      (run from apps/docs)
"""
import io
import json
import os
import re

DOCS = os.path.join("content", "docs")
BLOCK = re.compile(
    r"<Cards>\n((?:<Card [^\n]*</Card>\n)+)</Cards>\n\n"            # the card block
    r"((?:[ \t]+[^\n]*\n|- \[[^\]]+\]\([^)]+\)[^\n]*\n(?:[ \t]+[^\n]*\n)*)+)"  # stray continuation / bullets
)
BULLET = re.compile(r"^- \[([^\]]+)\]\(([^)]+)\)\s*(?:—\s*)?([\s\S]*)$")


def fix(text):
    def repl(m):
        cards = m.group(1).rstrip("\n").split("\n")
        tail = m.group(2)
        # split the tail into: continuation of the last card, then bullet entries
        lines = tail.rstrip("\n").split("\n")
        cont, bullets, cur = [], [], None
        for ln in lines:
            if ln.startswith("- ["):
                cur = [ln]
                bullets.append(cur)
            elif cur is not None:
                cur.append(ln.strip())
            else:
                cont.append(ln.strip())
        if cont:
            last = cards[-1]
            cards[-1] = re.sub(r"</Card>$", "", last).rstrip() + " " + " ".join(cont) + "</Card>"
        for b in bullets:
            bm = BULLET.match(" ".join(x.strip() for x in b))
            if not bm:
                return m.group(0)
            title, href, desc = bm.group(1), bm.group(2), (bm.group(3) or "").strip()
            cards.append(f"<Card title={json.dumps(title, ensure_ascii=False)} href={json.dumps(href)}>{desc}</Card>")
        # capitalise the first letter of each description for consistency
        cards = [re.sub(r'(">)([a-z])', lambda x: x.group(1) + x.group(2).upper(), c, count=1) for c in cards]
        return "<Cards>\n" + "\n".join(cards) + "\n</Cards>\n\n"
    return BLOCK.sub(repl, text)


changed = 0
for d, _, fs in os.walk(DOCS):
    for f in fs:
        if not f.endswith(".mdx"):
            continue
        p = os.path.join(d, f)
        s = io.open(p, encoding="utf-8").read().replace("\r\n", "\n")
        t = fix(s)
        if t != s:
            io.open(p, "w", encoding="utf-8").write(t)
            changed += 1
            print("fixed", os.path.relpath(p, DOCS))
print("pages fixed:", changed)
