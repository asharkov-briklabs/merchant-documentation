"""
Write the landing pages and the new pages of the Stripe-style structure.
Every page is assembled from verified content already on the site.

    python -I -X utf8 scripts/restructure-new-pages.py      (run from apps/docs)
"""
import os

DOCS = os.path.join("content", "docs")
TODAY = "2026-11-29"


def fm(title, description, page_type, status="verified", extra=""):
    return f'---\ntitle: "{title}"\ndescription: "{description}"\npageType: {page_type}\nstatus: {status}\nlastUpdated: "{TODAY}"\npriority: "P0"\n{extra}---\n\n'


def card(title, href, text):
    return f'<Card title="{title}" href="{href}">{text}</Card>'


def cards(*rows):
    return "<Cards>\n" + "\n".join(card(*r) for r in rows) + "\n</Cards>\n"


def steps_next(required, optional=()):
    out = "## Next steps\n\n**Required**\n\n" + cards(*required)
    if optional:
        out += "\n**Optional**\n\n" + cards(*optional)
    return out


P = {}

# ------------------------------------------------------------------ docs home
P["index.mdx"] = fm("VINR documentation", "Guides and references for taking card and wallet payments online and in person with VINR.", "landing") + f'''Explore the guides by product, or start with a quickstart.

{cards(("Get started with VINR", "/docs/get-started", "Create an account, pick an integration and take a first payment."),
       ("Quickstarts", "/docs/get-started/quickstarts", "A working payment in four short guides."),
       ("For business owners", "/docs/get-started/business", "Money, refunds, disputes and compliance, without code."))}
## Payments

{cards(("Checkout", "/docs/payments/checkout", "A payment page VINR hosts for you. Two server calls, no card data."),
       ("Payment links", "/docs/payments/payment-links", "Share a link or a QR code. No code."),
       ("Elements", "/docs/payments/elements", "VINR card fields inside your own page."),
       ("Direct API", "/docs/payments/direct-api", "Send card or token data from your own server."),
       ("In-person payments", "/docs/payments/in-person", "Terminals on their own, or driven by your till."),
       ("Payment methods", "/docs/payments/payment-methods", "Cards, Apple Pay, Google Pay and Click to Pay."),
       ("3-D Secure", "/docs/payments/3d-secure", "Challenges, exemptions and SCA."),
       ("Refunds and operations", "/docs/payments/operations", "Find, cancel, reverse and refund a payment."),
       ("Plugins", "/docs/payments/plugins", "WooCommerce, Shopify, Magento and more."))}
## Revenue

{cards(("Billing", "/docs/billing", "Subscriptions, invoices and usage."),
       ("Customer engagement", "/docs/engagement", "Loyalty, rewards and campaigns."))}
## Platforms

{cards(("Platforms and marketplaces", "/docs/platforms", "Onboard sub-merchants, split payments and pay out."))}
## Operations

{cards(("Settlement and payouts", "/docs/operations/balances", "What is pending, settled and paid out."),
       ("Reports", "/docs/operations/reports", "Transactions, settlement, fees and chargebacks."),
       ("Disputes", "/docs/operations/disputes", "What happens when a cardholder disputes a payment."),
       ("Fraud and risk", "/docs/operations/risk/fraud", "Screening, holds and the review queue."),
       ("Compliance", "/docs/operations/compliance", "PCI DSS, fiscal receipts, privacy, AML and legal documents."))}
## Developer resources

{cards(("API reference", "/api-reference", "Every endpoint of the four VINR APIs, with samples in six languages."),
       ("API keys", "/docs/developers/api-keys", "Authenticate your calls."),
       ("Testing", "/docs/developers/testing", "Test cards and the scenarios to run."),
       ("Response codes", "/docs/developers/response-codes", "Every result code and what to do about it."),
       ("Developer tools", "/docs/developers/tools", "OpenAPI files and the Postman collection."),
       ("Changelog", "/docs/developers/changelog", "API and documentation changes."))}
Need help? See [Support](/docs/support).
'''

# ------------------------------------------------------------------ get started
P["get-started/index.mdx"] = fm("Get started", "Create an account, learn how VINR works, pick an integration and take your first payment.", "landing") + f'''Everything you need before your first live payment, in the order you need it.

{cards(("Choose your integration", "/docs/get-started/choose-integration", "Start here if you are a developer: Checkout, Elements or the Direct API."))}
## Start building

{cards(("How VINR works", "/docs/get-started/how-acquiring-works", "The partner bank, the processor and VINR, and who does what with your money."),
       ("How a payment moves", "/docs/get-started/how-payments-work", "The two server APIs, the two client pieces, and a payment step by step."),
       ("Create and activate your account", "/docs/get-started/account", "Apply online, what is collected, who approves."),
       ("Get your API keys", "/docs/developers/api-keys", "Create a key in the Dashboard and choose its role."),
       ("Quickstarts", "/docs/get-started/quickstarts", "Checkout, Elements, the Payments API and Cloud POS."),
       ("Use VINR without code", "/docs/get-started/no-code", "Payment links, plugins and standalone terminals."))}
## Follow a checklist

{cards(("Integration checklist: online", "/docs/get-started/checklist-online", "Every step from your first key to your first live online payment."),
       ("Integration checklist: in-person", "/docs/get-started/checklist-in-person", "Every step from your first terminal to your first live sale."))}
## Common use cases

{cards(("Use cases", "/docs/get-started/use-cases", "Subscriptions, invoices, loyalty and more, end to end."),
       ("Industries", "/docs/get-started/industries", "What matters for retail, hospitality, EV charging and others."),
       ("Where VINR is available", "/docs/get-started/markets", "Countries, channels, methods and currencies."))}
## Before you go live

{cards(("Test your integration", "/docs/developers/testing", "Test cards and the scenarios to run."),
       ("Go-live checklist", "/docs/get-started/go-live/checklist", "What to check before you switch to your live key."),
       ("Security", "/docs/developers/security", "Keys, card data and callbacks."))}
## More resources

- [For business owners](/docs/get-started/business)
- [Glossary](/docs/get-started/glossary)
- [Support](/docs/support)
'''

P["get-started/quickstarts/index.mdx"] = fm("Quickstarts", "Four short guides, each ending in a working payment.", "landing") + f'''Pick the one that matches how you take payments. Each takes about fifteen minutes and links to the full guide.

## Online

{cards(("Checkout quickstart", "/docs/get-started/quickstarts/checkout", "A VINR-hosted payment page. Two server calls and a redirect."),
       ("Elements quickstart", "/docs/get-started/quickstarts/elements", "Card fields in your own page, encrypted in the browser."),
       ("Payments API quickstart", "/docs/get-started/quickstarts/direct-api", "One server-to-server call. Your servers are in PCI scope."))}
## In person

{cards(("Cloud POS quickstart", "/docs/get-started/quickstarts/cloud-pos", "Run a sale on a terminal from your point-of-sale system."))}
Not sure which to pick? See [Choose your integration](/docs/get-started/choose-integration).
'''

P["get-started/quickstarts/checkout.mdx"] = fm("Quickstart: Checkout", "Take a first payment on a VINR-hosted page: create a session, redirect the customer, verify the result.", "quickstart") + '''At the end you have a payment taken on VINR's hosted page and verified by your server.

## Before you begin

- An `X-Api-Key`. See [API keys](/docs/developers/api-keys).
- A page on your site for the customer to return to.

<Steps>

### Create a session on your server

```bash
curl https://edge.vinr.com/checkout/session \\
  -H "Content-Type: application/json" \\
  -H "X-Api-Key: api_…" \\
  -d '{
    "amount": 850,
    "currency": "EUR",
    "successUrl": "https://shop.example.com/checkout/success",
    "cancelUrl": "https://shop.example.com/checkout/cancel"
  }'
```

`amount` is in minor units: `850` is €8.50. The response carries the session `id`.

### Send the customer to the payment page

Redirect the browser to the page for that session:

```
https://checkout.vinr.com/checkout/{id}
```

The page shows the card form and the wallets enabled on your account, and handles 3-D Secure.

### Verify the result before you fulfil

The browser returns to `successUrl` with `sessionId` in the query string. Do not trust the redirect. Ask VINR:

```bash
curl https://edge.vinr.com/checkout/session/{id}/result \\
  -H "X-Api-Key: api_…"
```

A `400` means the session is not completed yet. A `200` carries the amount and currency that were charged, and the `transactionRef` you need for a refund.

</Steps>

## Test it

Use Visa `4341792000000044`, expiry `12/28`, CVV `678`. An amount of `1005` declines; `650` forces a 3-D Secure challenge. See [Testing](/docs/developers/testing).

''' + steps_next(
    [("Checkout: the full guide", "/docs/payments/checkout", "Every session field, what the customer sees, and the result object."),
     ("Go-live checklist", "/docs/get-started/go-live/checklist", "What to check before you switch to your live key.")],
    [("Customize Checkout", "/docs/payments/checkout/customize", "Branding, cart, shipping, currencies and the pay button."),
     ("Refunds", "/docs/payments/operations/refunds", "Return money after a payment."),
     ("Save a card", "/docs/payments/scenarios/save-a-card", "Let returning customers pay faster.")])

P["get-started/quickstarts/elements.mdx"] = fm("Quickstart: Elements", "Take a first payment with VINR card fields in your own page: create an intent, mount the fields, process the encrypted card.", "quickstart") + '''At the end you have a card form in your own page whose card data never reaches your server unencrypted.

## Before you begin

- An `X-Api-Key`. See [API keys](/docs/developers/api-keys).
- A frontend build with npm.

<Steps>

### Create a payment intent on your server

```bash
curl https://edge.vinr.com/checkout/intent \\
  -H "Content-Type: application/json" \\
  -H "X-Api-Key: api_…" \\
  -d '{ "amount": 850, "currency": "EUR", "description": "Order #10293" }'
```

Send the intent's `id`, `publicKey` and `accountId` to your frontend.

### Mount the card form

```bash
npm install @vinr/elements
```

```js
import { VinrSDK } from '@vinr/elements';

const sdk = new VinrSDK({
  merchantId: intent.accountId,
  publicKey: intent.publicKey,
  secureFormsUrl: 'https://elements.vinr.com',
});
sdk.createStandardPaymentElement('#payment-element');
```

### Submit and receive the encrypted card

```js
document.querySelector('#pay-button').addEventListener('click', () => sdk.submit(intent.amount, intent.currency));

sdk.on('token_received', async (data) => {
  const encryptedCard = data.payload?.card;
  if (encryptedCard) await sendToYourServer(intent.id, encryptedCard);
});
```

### Process the payment on your server

```bash
curl https://edge.vinr.com/checkout/intent/{id}/process \\
  -H "Content-Type: application/json" \\
  -d '{
    "paymentMethod": { "encryptedCard": { "payload": "<base64 ciphertext from token_received>" } },
    "billingDetails": {
      "name": "John Smith",
      "email": "john.smith@test.com",
      "address": { "line1": "12 Harbour Street", "city": "Dublin", "country": "IE", "postalCode": "D01 F5P2" }
    }
  }'
```

VINR charges the amount stored on the intent. If the issuer asks for a 3-D Secure challenge, the response says so and you show it. See [Handle a challenge](/docs/payments/3d-secure/handle-a-challenge).

</Steps>

## Test it

Use Visa `4341792000000044`, expiry `12/28`, CVV `678`. An amount of `650` forces a challenge. See [Testing](/docs/developers/testing).

''' + steps_next(
    [("Elements: the full guide", "/docs/payments/elements", "Billing details, results, holds and saved cards."),
     ("Handle a 3-D Secure challenge", "/docs/payments/3d-secure/handle-a-challenge", "Elements does not do this for you."),
     ("Go-live checklist", "/docs/get-started/go-live/checklist", "What to check before you switch to your live key.")],
    [("Drop-in or individual fields", "/docs/payments/elements/drop-in-vs-fields", "Choose which element to mount."),
     ("Appearance", "/docs/payments/elements/appearance", "Match the fields to your page."),
     ("React", "/docs/payments/elements/react", "Use the React bindings.")])

P["get-started/quickstarts/direct-api.mdx"] = fm("Quickstart: Payments API", "Authorize a card with one server-to-server call and read the result.", "quickstart") + '''At the end you have an authorized payment and the `transactionRef` that every later capture, refund or reversal needs.

<Callout type="warn">
Sending a raw card number puts your servers in PCI DSS scope, and the Direct API requires enablement. If you do not need that, use [Checkout](/docs/get-started/quickstarts/checkout) or [Elements](/docs/get-started/quickstarts/elements).
</Callout>

## Before you begin

- An `X-Api-Key`. See [API keys](/docs/developers/api-keys).
- Your own PCI attestation on file with VINR. See [PCI DSS](/docs/operations/compliance/pci-dss).

<Steps>

### Create an authorization

```bash
curl https://edge.vinr.com/payments/authorization \\
  -H "Content-Type: application/json" \\
  -H "X-Api-Key: api_…" \\
  -d '{
    "amount": { "value": 850, "currency": "EUR" },
    "method": { "card": { "pan": "4341792000000044", "expiry": "2812", "cvv2": "678" } },
    "purchaseDetails": { "description": "Order #10293" }
  }'
```

By default this reserves and settles the funds in one call.

### Read the result

A processed call always returns HTTP `200`. The outcome is the numeric `code` in the body: `2000` is approved. Keep the `transactionRef`.

Anything else is a decline, a risk decision or a request for 3-D Secure. See [Response codes](/docs/developers/response-codes) and [Read the response](/docs/payments/direct-api/response).

### Handle a challenge if the issuer asks

When the response carries a `challengeUrl`, load it in an iframe and continue the payment afterwards. See [Handle a challenge](/docs/payments/3d-secure/handle-a-challenge).

</Steps>

## Test it

An amount of `1005` declines; `650` forces a challenge. See [Testing](/docs/developers/testing).

''' + steps_next(
    [("Direct API: the full guide", "/docs/payments/direct-api", "Every request field and processing option."),
     ("Read the response", "/docs/payments/direct-api/response", "Codes, references and what to store."),
     ("Go-live checklist", "/docs/get-started/go-live/checklist", "What to check before you switch to your live key.")],
    [("Authorize now, capture later", "/docs/payments/scenarios/capture", "Hold funds and capture when you ship."),
     ("Save a card", "/docs/payments/scenarios/save-a-card", "Charge a token instead of a card number."),
     ("Idempotency", "/docs/developers/idempotency", "Which requests are safe to retry.")])

P["get-started/quickstarts/cloud-pos.mdx"] = fm("Quickstart: Cloud POS", "Run a sale on a VINR terminal from your point-of-sale system with one API call.", "quickstart") + '''At the end your till has run a card sale on a terminal and read the outcome.

## Before you begin

- A terminal that is [activated](/docs/payments/in-person/setup/activate).
- [External POS control](/docs/payments/in-person/setup/settings) switched on for that terminal.
- An API key with the **Operations** or **Admin** role. See [API keys](/docs/developers/api-keys).

<Callout type="warn">
The in-person sandbox is not open yet. These are real transactions: use your own card, keep amounts low and [refund](/docs/payments/in-person/cloud-pos/refunds) each one.
</Callout>

<Steps>

### Send the sale

```bash
curl https://api.vinr.com/pos-transactions \\
  -X POST \\
  -H "X-Api-Key: api_<your_operations_key>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "terminalId": "0198e0c1-4f2a-7c31-9a44-6b21f0f1a2b3",
    "requestId": "order-40218-sale-1",
    "operation": "SALE",
    "amountMinor": 2450,
    "currency": "EUR"
  }'
```

`requestId` is your idempotency key. Reuse it to retry the same sale safely.

### The customer presents a card

The terminal prompts for the card. Your request stays open until the terminal reports the outcome.

### Read the result

`status` is the delivery lifecycle. The card outcome is in `result`: `result.responseCode` tells you whether the sale was approved, and `result.orderCode` is what you need to refund it later.

</Steps>

''' + steps_next(
    [("Cloud POS: the full guide", "/docs/payments/in-person/cloud-pos", "Addressing a terminal, every operation, every field."),
     ("Statuses and refusals", "/docs/payments/in-person/cloud-pos/statuses", "Read every outcome correctly."),
     ("Idempotency and retries", "/docs/payments/in-person/cloud-pos/idempotency", "Never charge twice after a network failure.")],
    [("Get the result another way", "/docs/payments/in-person/cloud-pos/results", "Polling and callbacks instead of a held-open call."),
     ("Refunds and reversals", "/docs/payments/in-person/cloud-pos/refunds", "Give money back from the till."),
     ("Tips", "/docs/payments/in-person/cloud-pos/tips", "Add a tip to a sale.")])

P["get-started/no-code.mdx"] = fm("Use VINR without code", "Four ways to take payments with VINR without writing an integration.", "guide") + f'''You can take payments on VINR without a developer. Each option below works from the VINR Dashboard, your shop platform or the terminal itself.

## Share a payment link

A payment link opens VINR's hosted payment page from a URL or a QR code. Use it for invoices, phone orders, social media or a sign at the counter. VINR support sets the link up for you today.

{cards(("Payment links", "/docs/payments/payment-links", "What a link can do and how to confirm a payment."),
       ("Pay by link in store", "/docs/payments/payment-links/in-store", "Show the link as a QR code at the counter."))}
## Install a plugin

If your shop runs on a supported platform, a VINR plugin adds VINR as a payment method without custom code.

{cards(("Plugins", "/docs/payments/plugins", "WooCommerce, Shopify, Magento, PrestaShop, OpenCart, Shopware 6 and Salesforce Commerce Cloud."))}
## Use a terminal on its own

A VINR terminal takes card payments out of the box. The cashier types the amount and the customer pays. No till integration is needed.

{cards(("How in-person payments work", "/docs/payments/in-person", "Standalone terminals, and when to integrate."),
       ("Set up locations and terminals", "/docs/payments/in-person/setup", "Create your shops and activate terminals in the Dashboard."))}
## Run your account from the Dashboard

Find a payment, refund it and download reports without an API.

{cards(("Find a payment", "/docs/payments/operations/find-a-payment", "Look up any payment by amount, date or status."),
       ("Refunds", "/docs/payments/operations/refunds", "Refund from the Dashboard once a payment is settled."),
       ("Reports", "/docs/operations/reports", "Download transactions, settlement and fees."))}
## Related

- [For business owners](/docs/get-started/business)
- [Create and activate your account](/docs/get-started/account)
'''

P["get-started/checklist-online.mdx"] = fm("Integration checklist: online payments", "Every step from your first API key to your first live online payment, in order.", "guide") + '''Work through the steps in order. Each one links to the guide that covers it.

## Set up

1. **Create your account and apply for live access.** [Create and activate your account](/docs/get-started/account)
2. **Choose an integration.** Checkout, Elements or the Direct API. [Choose your integration](/docs/get-started/choose-integration)
3. **Create an API key** with the role your integration needs. [API keys](/docs/developers/api-keys)

## Build

4. **Take a first payment.** Follow the quickstart for your integration. [Quickstarts](/docs/get-started/quickstarts)
5. **Verify every result on your server** before you fulfil an order. [Checkout](/docs/payments/checkout) · [Elements](/docs/payments/elements) · [Direct API response](/docs/payments/direct-api/response)
6. **Handle 3-D Secure.** Checkout does it for you; Elements and the Direct API need your page to show the challenge. [How 3DS works](/docs/payments/3d-secure)
7. **Handle declines and errors.** Show the customer a clear message and never retry in a loop. [Declines and retries](/docs/payments/operations/declines) · [Errors](/docs/developers/errors)
8. **Make retries safe.** [Idempotency](/docs/developers/idempotency)

## Add what your business needs

9. **Refunds and cancellations.** [Refunds](/docs/payments/operations/refunds) · [Cancel and reverse](/docs/payments/operations/cancel-and-reverse)
10. **Wallets.** [Apple Pay](/docs/payments/payment-methods/apple-pay) · [Google Pay](/docs/payments/payment-methods/google-pay) · [Click to Pay](/docs/payments/payment-methods/click-to-pay)
11. **Capture later, saved cards or recurring charges**, if you use them. [Payment scenarios](/docs/payments/scenarios)

## Test and go live

12. **Run the test scenarios:** an approval, a decline, a frictionless authentication, a challenge and a cancellation. [Testing](/docs/developers/testing)
13. **Check your security set-up.** [Security](/docs/developers/security) · [PCI DSS](/docs/operations/compliance/pci-dss)
14. **Go through the go-live checklist** and switch to your live key. [Go-live checklist](/docs/get-started/go-live/checklist)

## Related

- [Integration checklist: in-person](/docs/get-started/checklist-in-person)
- [Support](/docs/support)
'''

P["get-started/checklist-in-person.mdx"] = fm("Integration checklist: in-person payments", "Every step from your first terminal to your first live sale, in order.", "guide") + '''Work through the steps in order. Each one links to the guide that covers it.

## Set up

1. **Create your account and apply for live access.** [Create and activate your account](/docs/get-started/account)
2. **Choose how the terminal is driven:** on its own, from your till through Cloud POS, or over your local network. [Choose your in-person integration](/docs/payments/in-person/choose-integration)
3. **Create your locations.** [Locations](/docs/payments/in-person/setup/locations)
4. **Add and activate your terminals.** [Terminals](/docs/payments/in-person/setup/terminals) · [Activate](/docs/payments/in-person/setup/activate)
5. **Set terminal settings and users.** [Settings](/docs/payments/in-person/setup/settings) · [Terminal users](/docs/payments/in-person/setup/terminal-users)

## Build, if your till drives the terminal

6. **Create an Operations key** and switch on external POS control. [API keys](/docs/developers/api-keys)
7. **Run a first sale.** [Cloud POS quickstart](/docs/get-started/quickstarts/cloud-pos) or [Local integration](/docs/payments/in-person/local)
8. **Read every outcome correctly.** [Statuses and refusals](/docs/payments/in-person/cloud-pos/statuses)
9. **Make retries safe.** [Idempotency and retries](/docs/payments/in-person/cloud-pos/idempotency)
10. **Refunds and reversals from the till.** [Refunds and reversals](/docs/payments/in-person/cloud-pos/refunds)
11. **Tips and pre-authorizations**, if you use them. [Tips](/docs/payments/in-person/cloud-pos/tips) · [Pre-authorization](/docs/payments/in-person/cloud-pos/preauth)
12. **Verify callbacks**, if you use them. [Callbacks](/docs/payments/in-person/cloud-pos/callbacks)

## Test and go live

13. **Test on a terminal set aside for it.** The in-person sandbox is not open yet, so these are real transactions: use your own card, keep amounts low and refund each one.
14. **Go through the go-live checklist.** [Go-live checklist](/docs/get-started/go-live/checklist)

## Related

- [Integration checklist: online](/docs/get-started/checklist-online)
- [Supported terminals](/docs/payments/in-person/terminals)
'''

P["get-started/use-cases/index.mdx"] = fm("Use cases", "End-to-end guides for common jobs: subscriptions, invoices, loyalty, local payment methods and moving to VINR.", "landing", status="confirmed") + f'''Each guide takes one job from start to finish and links to the product pages behind it.

## Billing

{cards(("Create a subscription", "/docs/get-started/use-cases/create-a-subscription", "Charge a customer on a schedule."),
       ("Offer a free trial", "/docs/get-started/use-cases/offer-a-free-trial", "Start a subscription without charging."),
       ("Send an invoice", "/docs/get-started/use-cases/send-an-invoice", "Bill a customer and collect payment."),
       ("Bill for usage", "/docs/get-started/use-cases/bill-for-usage", "Meter what a customer uses and charge for it."),
       ("Set up dunning", "/docs/get-started/use-cases/set-up-dunning", "Recover failed recurring payments."))}
## Customer engagement

{cards(("Launch a loyalty program", "/docs/get-started/use-cases/launch-a-loyalty-program", "Points, tiers and rewards."),
       ("Earn loyalty at checkout", "/docs/get-started/use-cases/earn-loyalty-at-checkout", "Award points when a customer pays."),
       ("Earn and redeem points", "/docs/get-started/use-cases/earn-and-redeem-points", "The full points cycle."),
       ("Run a promotion", "/docs/get-started/use-cases/run-a-promotion", "Time-limited offers."),
       ("Set up referrals", "/docs/get-started/use-cases/set-up-referrals", "Reward customers who bring others."))}
## Payments

{cards(("Accept local payment methods", "/docs/get-started/use-cases/accept-local-methods", "Offer the methods your customers expect."),
       ("Accept bank transfers", "/docs/get-started/use-cases/accept-bank-transfers", "Take payment by transfer."),
       ("Install the WooCommerce plugin", "/docs/get-started/use-cases/install-the-woocommerce-plugin", "Add VINR to a WooCommerce shop."),
       ("Migrate to VINR", "/docs/get-started/use-cases/migrate-to-vinr", "Move from another provider."))}
'''

# ------------------------------------------------------------------ payments
P["payments/index.mdx"] = fm("Payments", "Accept card and wallet payments online and in person with VINR.", "landing") + f'''Take a payment on a page VINR hosts, in your own page, from your server, or on a terminal.

{cards(("Choose your integration", "/docs/get-started/choose-integration", "Compare the online integrations field by field."))}
## Most popular

{cards(("Checkout quickstart", "/docs/get-started/quickstarts/checkout", "A hosted payment page in two server calls."),
       ("Cloud POS quickstart", "/docs/get-started/quickstarts/cloud-pos", "Run a sale on a terminal from your till."))}
## Online

{cards(("Online payments overview", "/docs/payments/online", "How the online integrations relate."),
       ("Checkout", "/docs/payments/checkout", "A payment page VINR hosts and brands for you."),
       ("Payment links", "/docs/payments/payment-links", "A link or QR code that opens Checkout. No code."),
       ("Elements", "/docs/payments/elements", "VINR card fields inside your own page."),
       ("Direct API", "/docs/payments/direct-api", "Card or token data from your own server."),
       ("Mobile apps", "/docs/payments/mobile-apps", "Take payments inside an iOS or Android app."),
       ("Plugins", "/docs/payments/plugins", "Ready-made integrations for shop platforms."))}
## In person

{cards(("How in-person payments work", "/docs/payments/in-person", "Standalone, Cloud POS or local integration."),
       ("Supported terminals", "/docs/payments/in-person/terminals", "The models, languages and what the cashier sees."),
       ("Set up locations and terminals", "/docs/payments/in-person/setup", "Locations, activation, settings and users."),
       ("Cloud POS", "/docs/payments/in-person/cloud-pos", "Drive a terminal from your point-of-sale system."),
       ("Local integration", "/docs/payments/in-person/local", "Connect your till to a terminal over your own network."))}
## Payment methods

{cards(("Payment methods", "/docs/payments/payment-methods", "What you can accept, and where."),
       ("Cards", "/docs/payments/payment-methods/cards", "Card schemes and how card payments behave."),
       ("Apple Pay", "/docs/payments/payment-methods/apple-pay", "On Checkout, Elements and the Direct API."),
       ("Google Pay", "/docs/payments/payment-methods/google-pay", "On Checkout, Elements and the Direct API."),
       ("Click to Pay", "/docs/payments/payment-methods/click-to-pay", "On Checkout."))}
## Authentication

{cards(("3-D Secure", "/docs/payments/3d-secure", "How authentication works on VINR."),
       ("Handle a challenge", "/docs/payments/3d-secure/handle-a-challenge", "Show the issuer's challenge and resume the payment."),
       ("SCA exemptions", "/docs/payments/3d-secure/exemptions", "When a challenge can be skipped."))}
## Payment scenarios

{cards(("Authorize now, capture later", "/docs/payments/scenarios/capture", "Hold funds and capture when you fulfil."),
       ("Adjust an authorization", "/docs/payments/scenarios/adjust-authorization", "Change the held amount."),
       ("Save a card", "/docs/payments/scenarios/save-a-card", "Keep a card as a token."),
       ("Recurring payments", "/docs/payments/scenarios/recurring", "Charge a saved card on a schedule."),
       ("Merchant-initiated charges", "/docs/payments/scenarios/merchant-initiated", "Charge when the customer is not present."),
       ("Verify a card", "/docs/payments/scenarios/verify-a-card", "Check a card without charging it."))}
## After the payment

{cards(("Find a payment", "/docs/payments/operations/find-a-payment", "In the Dashboard or the Transactions API."),
       ("Cancel and reverse", "/docs/payments/operations/cancel-and-reverse", "Release a hold before it clears."),
       ("Refunds", "/docs/payments/operations/refunds", "Return money after capture."),
       ("Declines and retries", "/docs/payments/operations/declines", "Tell soft from hard declines."),
       ("Receipts", "/docs/payments/operations/receipts", "What your customers receive."),
       ("Disputes", "/docs/payments/operations/disputes", "When a cardholder disputes a payment."))}
## More guides

- [Express checkout with Elements](/docs/payments/elements/express-checkout)
- [Phone and mail orders](/docs/payments/direct-api/phone-and-mail-orders)
- [Network and wallet tokens](/docs/payments/direct-api/network-tokens)
- [Pay by link in store](/docs/payments/payment-links/in-store)
- [Online and in-store together](/docs/payments/in-person/online-and-in-store)
- [Agentic commerce](/docs/payments/agentic-commerce)
- [API reference](/api-reference)
'''

P["payments/operations/disputes.mdx"] = fm("Disputes", "Where disputes and chargebacks are documented, and what to do first when one arrives.", "guide", status="confirmed") + '''A dispute is a cardholder's bank reversing a payment on the cardholder's behalf. The full guide lives under Operations, because the finance or operations team usually handles it.

## What to do when a dispute arrives

1. Read the notification email. It names the payment, the reason and your deadline.
2. Decide whether to accept the dispute or defend it.
3. If you defend it, reply to VINR support with your evidence before the deadline.

''' + cards(("Disputes and chargebacks", "/docs/operations/disputes", "The lifecycle, deadlines, evidence by reason, and prevention."),
            ("Refunds", "/docs/payments/operations/refunds", "A prompt refund costs less than a dispute."),
            ("3-D Secure", "/docs/payments/3d-secure", "An authenticated payment shifts fraud liability to the issuer."))

# ------------------------------------------------------------------ operations
P["operations/risk/index.mdx"] = fm("Risk and disputes", "How VINR screens payments, what a held payment means, and what happens when a cardholder disputes a charge.", "landing") + f'''Risk covers what happens before a payment is approved. Disputes cover what happens when a cardholder challenges it afterwards.

{cards(("Fraud and risk", "/docs/operations/risk/fraud", "The risk engine, risk declines, fraud scores, holds and the review queue."),
       ("Disputes and chargebacks", "/docs/operations/disputes", "The lifecycle, deadlines, evidence by reason, and prevention."),
       ("Reserves and holds", "/docs/operations/reserves-and-holds", "Why part of your funds may be held, and how they are released."),
       ("3-D Secure", "/docs/payments/3d-secure", "Authentication as fraud control."),
       ("AML and sanctions", "/docs/operations/compliance/aml", "What you may be asked for during a review."))}
'''

P["operations/compliance/index.mdx"] = fm("Compliance", "What card acquiring asks of you and of VINR: PCI DSS, strong customer authentication, fiscal receipts, privacy, AML and the legal documents.", "landing", status="confirmed") + f'''VINR and your partner bank carry most of the regulatory load. These pages say what remains yours.

## Card data and authentication

{cards(("PCI DSS", "/docs/operations/compliance/pci-dss", "Which self-assessment applies to each integration."),
       ("PSD2 and SCA", "/docs/payments/3d-secure/sca", "When strong customer authentication applies."),
       ("Security", "/docs/developers/security", "Keys, card data and callbacks."))}
## Your business

{cards(("Account verification", "/docs/get-started/account", "What is collected when you apply, and who approves."),
       ("AML and sanctions", "/docs/operations/compliance/aml", "Ongoing monitoring and what a review means for payouts."),
       ("Fiscal compliance", "/docs/operations/compliance/fiscal", "Fiscal receipts in Bulgaria, Greece and Romania."))}
## Your customers

{cards(("Privacy and data", "/docs/operations/compliance/gdpr", "The data processing agreement and your customers' requests."),
       ("Accessibility", "/docs/operations/compliance/accessibility", "The European Accessibility Act and VINR's payment pages."),
       ("Legal documents", "/docs/operations/compliance/legal", "Terms, policies and who the contracting parties are."))}
'''

# ------------------------------------------------------------------ developers
P["developers/index.mdx"] = fm("Developer resources", "Everything about building on VINR that is not specific to one product: keys, testing, errors, versioning and tools.", "landing") + f'''The four VINR APIs share one way of authenticating, one set of result codes and one set of tools.

{cards(("API reference", "/api-reference", "Every endpoint, object and error, with samples in six languages."))}
## Essentials

{cards(("API keys", "/docs/developers/api-keys", "Create a key, choose a role, store it safely."),
       ("Environments", "/docs/developers/environments", "Live and sandbox hosts for every API."),
       ("Testing", "/docs/developers/testing", "Test cards and the scenarios to run."),
       ("SDKs and libraries", "/docs/developers/sdks", "Elements for the browser, and HTTP samples in six languages."))}
## Handle results

{cards(("Response codes", "/docs/developers/response-codes", "Every numeric result code and what to do about it."),
       ("Errors", "/docs/developers/errors", "Error responses from each API."),
       ("Idempotency", "/docs/developers/idempotency", "Which requests are safe to retry, and how."),
       ("Callbacks and events", "/docs/developers/callbacks", "What VINR pushes to you, and what you read yourself."),
       ("Troubleshooting", "/docs/developers/troubleshooting", "The ten most common integration problems, with fixes."))}
## Make requests

{cards(("Pagination", "/docs/developers/pagination", "Page through lists."),
       ("Rate limits", "/docs/developers/rate-limits", "How many requests you can send."),
       ("Request IDs", "/docs/developers/request-ids", "The Brik-Trace-Id on every response."))}
## Versioning

{cards(("Versioning", "/docs/developers/versioning", "How the APIs change and what VINR commits to."),
       ("Changelog", "/docs/developers/changelog", "API and documentation changes, by date."))}
## Tools

{cards(("Developer tools", "/docs/developers/tools", "The OpenAPI documents and the Postman collection."),
       ("Documentation tools", "/docs/developers/documentation-tools", "llms.txt, Markdown pages and asking the docs a question."))}
## Security

{cards(("Security", "/docs/developers/security", "Keep keys, card data and callbacks safe."),
       ("PCI DSS", "/docs/operations/compliance/pci-dss", "What each integration asks of you."))}
'''

P["developers/sdks/index.mdx"] = fm("SDKs and libraries", "What VINR publishes for developers: the Elements package for the browser, and plain-HTTP samples for servers in six languages.", "guide") + '''VINR publishes one client package. Server integrations call the REST APIs directly.

## In the browser: Elements

`@vinr/elements` mounts VINR's card fields in your page and encrypts the card before it leaves the browser.

```bash
npm install @vinr/elements
```

''' + cards(("Elements JS SDK reference", "/docs/developers/sdks/elements", "The constructor, elements, methods, events and React bindings."),
            ("Elements quickstart", "/docs/get-started/quickstarts/elements", "A first payment with Elements.")) + '''
## On your server: plain HTTP

There are no VINR server libraries. Every API is a JSON REST API you call with your language's HTTP client and an `X-Api-Key` header. The [API reference](/api-reference) shows each request in cURL, Node.js, Python, PHP, Java and .NET, and you can switch language at the top of the code panel.

```bash
curl https://api.vinr.com/transactions?size=5 \\
  -H "X-Api-Key: api_…"
```

## Generate your own client

The four APIs are described by OpenAPI 3.1 documents, published with the docs. You can import them into your tooling or generate a client from them. VINR does not support generated clients.

''' + cards(("Developer tools", "/docs/developers/tools", "The OpenAPI documents and the Postman collection."),
            ("API reference", "/api-reference", "Every endpoint with samples in six languages.")) + '''
## In a mobile app

There is no native iOS or Android SDK. See [Mobile apps](/docs/payments/mobile-apps) for the supported approach.

## Related

- [API keys](/docs/developers/api-keys)
- [Versioning](/docs/developers/versioning)
'''

P["developers/documentation-tools.mdx"] = fm("Documentation tools", "Machine-readable ways to use these docs: llms.txt, a Markdown copy of every page, the OpenAPI documents, and asking the docs a question.", "guide") + '''These docs are written for people and built to be read by tools as well, including AI coding assistants.

## llms.txt

[`/llms.txt`](/llms.txt) lists every page with a one-line description, grouped by section. Give it to an assistant so it can find the right page.

## A Markdown copy of every page

Each page has **View as Markdown** and **Copy for LLM** under its title. They give you the page as plain Markdown, without navigation or styling, ready to paste into an assistant or to save locally.

## Ask about a page

**Ask about this page**, under each title, opens the docs assistant with that page as the subject. Its answers are drawn from these docs and link to the pages they came from. The search box in the header has the same assistant.

## OpenAPI documents

The four APIs are described by OpenAPI 3.1 documents, the same files the [API reference](/api-reference) is generated from.

| API | Document |
|---|---|
| Payments API | [`/openapi/payments.yaml`](/openapi/payments.yaml) |
| Checkout API | [`/openapi/checkout.yaml`](/openapi/checkout.yaml) |
| Transactions API | [`/openapi/transactions.yaml`](/openapi/transactions.yaml) |
| In-person API | [`/openapi/in-person.yaml`](/openapi/in-person.yaml) |

## Postman collection

One collection covers all four APIs. See [Developer tools](/docs/developers/tools).

## Stay up to date

The [Changelog](/docs/developers/changelog) lists API and documentation changes by date.

## Related

- [Developer tools](/docs/developers/tools)
- [SDKs and libraries](/docs/developers/sdks)
'''

P["developers/callbacks.mdx"] = fm("Callbacks and events", "What VINR sends to your server on its own, and what your server reads: POS callbacks for terminals, and result calls for online payments.", "concept") + '''VINR tells your server about an outcome in one of two ways, depending on the channel.

| Channel | How you learn the outcome | Pushed by VINR? |
|---|---|---|
| Checkout | Your server calls the session result | No |
| Elements | The process call returns it; your server can read the intent | No |
| Direct API | The authorization call returns it | No |
| Cloud POS | The request returns it, or you poll, or VINR calls your callback URL | Optional |

## Online payments: your server reads the result

There are no webhooks for online payments today. The outcome is in the response to the call that processes the payment, and Checkout has a result call for your server:

- **Checkout:** `GET /checkout/session/{id}/result`. See [Checkout](/docs/payments/checkout).
- **Elements:** the response to `POST /checkout/intent/{id}/process`. See [Elements](/docs/payments/elements).
- **Direct API:** the response to `POST /payments/authorization`. See [Read the response](/docs/payments/direct-api/response).

For anything that changes later, such as a refund settling or a dispute, read the payment from the [Transactions API](/api-reference/transactions) or the Dashboard. See [Find a payment](/docs/payments/operations/find-a-payment).

## In-person payments: POS callbacks

A Cloud POS request can name a callback URL. VINR then posts the outcome to your server, signed with `X-Brik-Signature`. Delivery is at-least-once, so make your endpoint idempotent.

''' + cards(("POS callbacks", "/docs/payments/in-person/cloud-pos/callbacks", "The body, the signature, retries and the URL rules."),
            ("Get the result", "/docs/payments/in-person/cloud-pos/results", "Held-open calls, polling and callbacks compared."),
            ("POS callbacks in the API reference", "/api-reference/pos-callbacks", "The exact payload.")) + '''
## Related

- [Idempotency](/docs/developers/idempotency)
- [Security](/docs/developers/security)
'''

for rel, text in P.items():
    path = os.path.join(DOCS, *rel.split("/"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8").write(text)
print("wrote", len(P), "pages")
