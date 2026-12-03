"""
Insert a sequence diagram of the core flow into each of the eight core pages,
just before the page's first "## " heading. Idempotent: a page that already has
a <SequenceDiagram> is skipped. Every step names a call documented on the page.

    python -I -X utf8 scripts/add-flow-diagrams.py      (run from apps/docs)
"""
import io
import os

DOCS = os.path.join("content", "docs")

B, S, V, I, T, P = "Customer's browser", "Your server", "VINR", "Card issuer", "Terminal", "Your POS"

DIAGRAMS = {
    "payments/checkout/index.mdx": ("A Checkout payment", [B, S, V], [
        (1, 2, "POST /checkout/session"),
        (2, 1, "Session id", True),
        (1, 0, "Redirect to checkout.vinr.com/checkout/{id}"),
        (0, 2, "Customer pays; 3-D Secure runs on the page"),
        (2, 0, "Redirect to successUrl?sessionId=…", True),
        (0, 1, "Browser returns to your site"),
        (1, 2, "GET /checkout/session/{id}/result"),
        (2, 1, "Amount, currency, transactionRef", True),
        ("note", 1, "Fulfil the order"),
    ]),
    "payments/elements/index.mdx": ("An Elements payment", [B, S, V], [
        (1, 2, "POST /checkout/intent"),
        (2, 1, "id, publicKey, accountId", True),
        (1, 0, "Pass the intent to your page"),
        ("note", 0, "@vinr/elements encrypts the card"),
        (0, 1, "Encrypted card (token_received)"),
        (1, 2, "POST /checkout/intent/{id}/process"),
        (2, 1, "Result, or nextAction: challenge", True),
        ("note", 1, "Fulfil, or show the 3-D Secure challenge"),
    ]),
    "payments/3d-secure/handle-a-challenge.mdx": ("A 3-D Secure challenge on the Payments API", [B, S, V, I], [
        (1, 2, "POST /payments/authorization"),
        (2, 3, "Authentication request"),
        (3, 2, "Challenge required", True),
        (2, 1, "challengeUrl, threeDSServerTransID", True),
        (1, 0, "Load challengeUrl in an iframe"),
        (0, 3, "Cardholder completes the challenge"),
        (3, 2, "Authentication result", True),
        (0, 1, "Completion message from the iframe"),
        (1, 2, "POST /payments/{transactionRef}/continue"),
        (2, 1, "Authorization result", True),
    ]),
    "payments/scenarios/capture.mdx": ("Authorize now, capture later", [S, V, I], [
        (0, 1, "POST /payments/authorization (processing.capture: false)"),
        (1, 2, "Authorize"),
        (2, 1, "Approved; funds held on the card", True),
        (1, 0, "transactionRef", True),
        ("note", 0, "Ship or fulfil the order"),
        (0, 1, "POST /payments/{transactionRef}/capture"),
        (1, 0, "Captured; the payment goes to settlement", True),
    ]),
    "payments/scenarios/save-a-card.mdx": ("Save a card, charge it later", [B, S, V], [
        (0, 2, "First payment with saveCard: true"),
        (2, 1, "token { token, panLast4, expiry, scheme }", True),
        ("note", 1, "Store the token with your customer"),
        (1, 2, "Later: POST /payments/authorization with method.token"),
        (2, 1, "Result and a new transactionRef", True),
    ]),
    "payments/operations/refunds.mdx": ("A refund after capture", [S, V, I, "Cardholder"], [
        (0, 1, "POST /transactions/{txRef}/refund (amount)"),
        ("note", 1, "Checks currency and the refundable total"),
        (1, 0, "Refund accepted", True),
        (1, 2, "Refund to the original card"),
        (2, 3, "Credit on the statement, usually 5 to 10 business days"),
    ]),
    "payments/in-person/cloud-pos/index.mdx": ("A Cloud POS sale", [P, V, T], [
        (0, 1, "POST /pos-transactions (operation: SALE)"),
        (1, 2, "Instruction over the terminal's management channel"),
        ("note", 2, "Customer presents the card"),
        (2, 1, "Outcome", True),
        (1, 0, "status + result (held-open call, poll, or callback)", True),
    ]),
    "payments/in-person/local.mdx": ("A sale over the local integration", [P, T, V], [
        (0, 1, "Open TCP to the terminal's IP:port"),
        (1, 0, "txReady", True),
        (0, 1, "Sale request (Viva ECR framing)"),
        ("note", 1, "Card read and PIN"),
        (1, 2, "Online authorization"),
        (2, 1, "Result", True),
        (1, 0, "Response with the outcome code", True),
    ]),
}


def mdx_value(s):
    return s.replace("{", "\\{").replace("}", "\\}") if False else s


def render(title, actors, steps):
    rows = []
    for st in steps:
        if st[0] == "note":
            rows.append(f'    {{ at: {st[1]}, note: {json(st[2])} }},')
        else:
            dashed = ", dashed: true" if len(st) > 3 and st[3] else ""
            rows.append(f"    {{ from: {st[0]}, to: {st[1]}, label: {json(st[2])}{dashed} }},")
    return (f'<SequenceDiagram\n  title={json(title)}\n  actors={{[{", ".join(json(a) for a in actors)}]}}\n'
            f'  steps={{[\n' + "\n".join(rows) + "\n  ]}\n/>\n\n")


def json(s):
    import json as j
    return j.dumps(s, ensure_ascii=False)


done = 0
for rel, (title, actors, steps) in DIAGRAMS.items():
    p = os.path.join(DOCS, *rel.split("/"))
    s = io.open(p, encoding="utf-8").read().replace("\r\n", "\n")
    if "<SequenceDiagram" in s:
        continue
    fm_end = s.index("\n---\n", 4) + 5
    i = s.find("\n## ", fm_end)
    i = len(s) if i < 0 else i + 1
    s = s[:i] + render(title, actors, steps) + s[i:]
    io.open(p, "w", encoding="utf-8").write(s)
    done += 1
print("added", done, "diagrams")
