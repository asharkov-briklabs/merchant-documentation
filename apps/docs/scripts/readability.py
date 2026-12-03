"""
Sentence-length report for guide pages (prose only: code, tables, components and headings removed).

    python -I -X utf8 scripts/readability.py                 # all guide pages, worst first
    python -I -X utf8 scripts/readability.py <file.mdx> ...  # just these files

Targets (Stripe/Adyen level): average <= 18 words per sentence, < 10% of sentences over 30 words.
"""
import os
import re
import sys

DOCS = os.path.join("content", "docs")


def prose(text):
    body = re.sub(r"^---\n[\s\S]*?\n---\n", "", text.replace("\r\n", "\n"))
    body = re.sub(r"```[\s\S]*?```", " ", body)
    body = re.sub(r"<(SequenceDiagram|ApiExample|TypeTable)[\s\S]*?/>", " ", body)
    body = re.sub(r"^\s*\|.*$", " ", body, flags=re.M)
    body = re.sub(r"^#+ .*$", " ", body, flags=re.M)
    body = re.sub(r"<[^>]+>", " ", body)
    body = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", body)
    body = re.sub(r"[`*_>]", " ", body)
    return body


def metrics(text):
    t = prose(text)
    sents = [s for s in re.split(r"(?<=[.!?])\s+|\n\s*\n|\n\s*[-*\d]+[.)]?\s", t) if len(s.split()) >= 4]
    if not sents:
        return 0, 0.0, 0, 0
    lens = [len(s.split()) for s in sents]
    return len(sents), round(sum(lens) / len(lens), 1), round(100 * sum(1 for l in lens if l > 30) / len(lens)), sum(lens)


files = sys.argv[1:]
if not files:
    for d, _, fs in os.walk(DOCS):
        if "api-reference" in d:
            continue
        files += [os.path.join(d, f) for f in fs if f.endswith(".mdx")]
rows = []
for f in files:
    n, avg, over, words = metrics(open(f, encoding="utf-8").read())
    if words >= 150:
        rows.append((over, avg, n, words, os.path.relpath(f, DOCS).replace(os.sep, "/")))
rows.sort(reverse=True)
tot_s = sum(r[2] for r in rows)
print(f"{'over30%':>7} {'avg':>5} {'sents':>5} {'words':>6}  page")
for over, avg, n, words, rel in rows:
    print(f"{over:>6}% {avg:>5} {n:>5} {words:>6}  {rel}")
if rows:
    w_avg = round(sum(r[1] * r[2] for r in rows) / tot_s, 1)
    print(f"\n{len(rows)} pages, weighted average {w_avg} words per sentence")
