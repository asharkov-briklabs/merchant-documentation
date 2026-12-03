/**
 * Page plan for the Stripe-style API reference.
 *
 * Every page is generated from one of the real VINR OpenAPI documents in
 * `apps/docs/openapi/`. The generator (`generate-api-reference.mjs`) reads this
 * plan, resolves the schemas and operations it names, and writes one MDX page
 * per entry into `content/docs/api-reference/`, plus the sidebar `meta.json`.
 *
 * Hand-written pages (overview, authentication, errors, …) are listed in
 * `HANDWRITTEN` so the sidebar can include them; the generator never touches
 * their files.
 *
 * Conventions mirror docs.stripe.com/api:
 *   - a resource page starts with "The <x> object" (attributes + example),
 *   - then one section per endpoint: description, Parameters, Returns, sample,
 *   - request/response samples live in the sticky right rail (<ApiExample>).
 */

export const SITE = {
  keyEnv: "VINR_API_KEY",
};

/** Sidebar entries that are maintained by hand (slug → title). */
export const HANDWRITTEN = {
  core: [
    "index",
    "authentication",
    "environments",
    "errors",
    "response-codes",
    "idempotency",
    "pagination",
    "rate-limits",
    "request-ids",
    "versioning",
    "tools",
  ],
  sdks: [], // the Elements SDK reference lives at /docs/developers/sdks/elements
};

export const APIS = [
  {
    id: "payments",
    file: "payments.yaml",
    label: "Payments API",
    pages: [
      {
        slug: "authorizations",
        title: "Authorizations",
        description:
          "Reserve funds on a card from your server, then capture, resize, extend, reverse or cancel the authorization.",
        intro: `An **authorization** is the first and most important call in the Payments API: it reserves the
payment amount on the cardholder's account and returns a \`transactionRef\` that every later call
(capture, refund, reversal, 3-D Secure continuation) refers back to.

By default an authorization is captured automatically in VINR's normal processing cycle, so a single
\`POST /payments/authorization\` is a complete sale. Set \`processing.capture\` to \`false\` to hold the
funds and capture later, or \`processing.preauth\` to \`true\` when you don't yet know the final amount
(hotels, rentals, EV charging) and want to increment or resize it before capturing.

**Every processed call returns HTTP 200**, whether the issuer approved or declined. The outcome is the
numeric \`code\` in the body — \`2xxx\` approved, everything else a decline or error. See
[Response codes](/api-reference/response-codes). A \`code\` of \`6000\` means the body is a
[3-D Secure challenge](/api-reference/3d-secure) instead of an authorization response.

Call this API only from your own backend; every request carries your secret
[API key](/api-reference/authentication). If you are building a browser checkout, use the
[Checkout API](/api-reference/sessions) instead.`,
        objects: [
          {
            schema: "AuthorizationResponse",
            title: "The authorization response object",
            text: "Returned by every Payments API call that processes a transaction. `code` carries the real result; `transactionRef` is the handle for every follow-up call.",
            example: "paths./payments/authorization.post.responses.200.content.application/json.examples.approved.value",
          },
          {
            schema: "CaptureSuccessResponse",
            title: "The capture success object",
            text: "Returned by a successful capture (`code` `2001`). A capture that could not be performed returns an authorization-response-shaped error with a `7xxx` code instead.",
            example: "paths./payments/{transactionRef}/capture.post.responses.200.content.application/json.examples.captured.value",
          },
        ],
        ops: [
          "createAuthorization",
          "captureAuthorization",
          "cancelAuthorization",
          "reverseAuthorization",
          "updateAuthorization",
          "incrementAuthorization",
          "reauthorizeTransaction",
        ],
      },
      {
        slug: "3d-secure",
        title: "3-D Secure",
        description:
          "The challenge response an authorization can return, the authentication objects you send back, and the call that resumes the payment.",
        intro: `When the issuer or the card scheme requires strong customer authentication, \`POST /payments/authorization\`
(or \`POST /payments/subscription\`) returns a **3-D Secure challenge** — \`code\` \`6000\` — instead of the usual
outcome. Load \`challenge.challengeUrl\` in the cardholder's browser (typically in an iframe), wait for the
challenge to complete, then call \`POST /payments/{transactionRef}/continue\` with the same
\`threeDSServerTransID\` so VINR can resume the original authorization with the authentication result.

If you run 3DS with your own provider — or hold a scheme network-token authentication — pass the result
through as an **external** authentication on the original request instead, and no challenge round-trip
is needed. The guides cover each path: [How 3DS works](/docs/payments/3d-secure),
[Handle a challenge](/docs/payments/3d-secure/handle-a-challenge),
[Use your own 3DS provider](/docs/payments/3d-secure/own-3ds) and
[SCA exemptions](/docs/payments/3d-secure/exemptions).`,
        objects: [
          {
            schema: "ThreeDSChallengeResponse",
            title: "The 3DS challenge object",
            text: "Returned instead of an authorization response when the scheme requires a challenge (`code` `6000`).",
            example: "paths./payments/authorization.post.responses.200.content.application/json.examples.challenge.value",
          },
          {
            schema: "Authentication",
            title: "The authentication object",
            text: "3DS authentication data sent on an authorization, subscription, verification or continue call. Either a reference to a challenge VINR ran (`internal`) or a result you obtained yourself (`external`). The `type` field is the discriminator and must always be sent.",
          },
          {
            schema: "BrowserData",
            title: "The browser data object",
            text: "A fingerprint of the cardholder's browser, used by the issuer's risk-based authentication. Send it on every card-not-present authorization — leaving fields out lowers approval rates.",
          },
        ],
        ops: ["continueThreeDSTransaction"],
      },
      {
        slug: "payment-methods",
        title: "Payment methods",
        description:
          "The `method` object every Payments API request carries: a raw card, a stored token, or a network token from a wallet.",
        intro: `Every Payments API request that moves money names its payment method in a \`method\` object. Exactly one of
\`card\`, \`token\` or \`remote\` must be present — there is no \`type\` discriminator; VINR identifies the method
by which object you send.

- **\`card\`** — raw card data. Only from a PCI-scoped server; most integrations should let
  [Elements](/docs/payments/elements) collect the card instead.
- **\`token\`** — a stored card token VINR issued on an earlier call with \`processing.saveCard: true\`.
  See [Tokens](/api-reference/tokens) and [Save a card](/docs/payments/scenarios/save-a-card).
- **\`remote\`** — a network token (DPAN) from a wallet or remote-commerce program such as Click to Pay.
  See [Network and wallet tokens](/docs/payments/direct-api/network-tokens).

These objects are request-only; they never appear in a response.`,
        objects: [
          { schema: "PaymentMethod", title: "The payment method object" },
          { schema: "CardPaymentMethod", title: "The card object", text: "Raw card data." },
          { schema: "TokenPaymentMethod", title: "The token object", text: "A previously stored card token." },
          { schema: "RemotePaymentMethod", title: "The remote (network token) object", text: "A network token from a wallet or remote-commerce program." },
          { schema: "Cardholder", title: "The cardholder object", text: "Optional cardholder identity fields. When `cardholderName` is present VINR runs the scheme's account-name verification." },
          { schema: "InputAddress", title: "The address object", text: "A postal address, used for address verification (AVS) and for 3DS risk assessment." },
          { schema: "PurchaseDetails", title: "The purchase details object", text: "What the cardholder is buying, and the reference they will see at their bank." },
        ],
        ops: [],
      },
      {
        slug: "refunds",
        title: "Refunds",
        description: "Return captured funds to the cardholder, partially or in full.",
        intro: `A **refund** moves money back from your account to the cardholder after a transaction has been captured.
Refunds can be partial or full, the total refunded can never exceed the original transaction, and only one
refund may be pending against a transaction at a time.

This is the Payments API refund, which takes the payment method again. If you only hold the
\`transactionRef\` — for example a hosted-checkout payment you found through the Transactions API — use
[\`POST /transactions/{txRef}/refund\`](/api-reference/transaction-operations) instead, which looks the
method up for you. The guide [Refunds](/docs/payments/operations/refunds) compares both.

Before the transaction has been captured, don't refund it — [reverse or cancel](/api-reference/authorizations#reverse-partially-or-fully-an-authorization)
the authorization instead, which releases the hold without a money movement.`,
        objects: [],
        ops: ["refundTransaction"],
      },
      {
        slug: "additional-charges",
        title: "Additional charges",
        description: "Charge a no-show penalty or a delayed charge against a card used in a past transaction, by reference only.",
        intro: `An **additional charge** is an industry-practice merchant-initiated transaction billed against the card used in a
past transaction. You reference the earlier \`transactionRef\`; no card data is sent.

Two reasons are supported:

- **\`NoShow\`** — a cancellation penalty charged under your posted policy when the customer did not show up.
- **\`DelayedCharge\`** — a supplemental charge after services already billed were rendered (mini-bar, damage, extra mileage).

Both are merchant-initiated transactions under the card schemes' stored-credential rules, so the original
transaction must have been a cardholder-initiated one on the same card. See
[Merchant-initiated charges](/docs/payments/scenarios/merchant-initiated).`,
        objects: [],
        ops: ["chargeAdditionalAmount"],
      },
      {
        slug: "subscriptions",
        title: "Subscriptions",
        description: "Take the first payment of a recurring contract, charge later instalments on your own schedule, and cancel.",
        intro: `A **subscription** in the Payments API is a stored-credential agreement: the initial call charges the card for the
first payment and stores the token and the recurring contract (frequency, amount rule, end date). Every later
charge is made by you, on your own billing schedule, against the \`transactionRef\` the initial call returned —
VINR does not run the schedule for you.

The initial call behaves like an [authorization](/api-reference/authorizations): it can return a
[3DS challenge](/api-reference/3d-secure) that you resume with \`POST /payments/{transactionRef}/continue\`.
Subsequent charges carry no card data and no challenge; they replay the stored token with the mandate recorded
on the subscription.

See [Recurring payments](/docs/payments/scenarios/recurring) for the end-to-end guide.`,
        objects: [
          { schema: "RecurringContract", title: "The recurring contract object", text: "The schedule and amount rule the subscription follows, sent once on the initial charge." },
        ],
        ops: ["createSubscription", "chargeSubsequentSubscription", "unsubscribe"],
      },
      {
        slug: "tokens",
        title: "Tokens",
        description: "Stored-card tokens VINR issues when a cardholder asks to save their card, and how to remove one.",
        intro: `A **token** stands in for a card the cardholder asked you to save. Request one by setting
\`processing.saveCard\` to \`true\` on an [authorization](/api-reference/authorizations); the response then carries a
\`token\` object. Store its \`token\` value and send it back as \`method.token.value\` on later requests — see
[Save a card](/docs/payments/scenarios/save-a-card).

A token is only ever created by an authorization, never by its own call. It can be removed, which permanently
stops any further use.`,
        objects: [
          {
            schema: "TokenResponse",
            title: "The token object",
            text: "Present on an authorization response when `processing.saveCard` was `true`.",
          },
        ],
        ops: ["deleteToken"],
      },
      {
        slug: "verification",
        title: "Card verification",
        description: "Check that a card, address or security code is valid without reserving any funds.",
        intro: `A **verification** sends a zero-amount authorization to the scheme purely to validate the supplied cardholder
data. Nothing is reserved and nothing is charged. Use it to check a card before saving it, to run address
verification, or to confirm a security code or account name.

A stored token cannot be verified — send \`method.card\` or \`method.remote\`. See
[Verify a card](/docs/payments/scenarios/verify-a-card).`,
        objects: [],
        ops: ["verifyCardholderData"],
      },
    ],
  },
  {
    id: "checkout",
    file: "checkout.yaml",
    label: "Checkout API",
    pages: [
      {
        slug: "sessions",
        title: "Checkout sessions",
        description: "Create a hosted checkout session from your server, send the customer to the VINR-hosted page, and read the result.",
        intro: `A **session** is a single hosted-checkout attempt: the amount, the cart, where to send the customer afterwards,
and the configuration that styles the page. Your server creates it with your API key; the customer's browser
then drives it to completion on \`checkout.vinr.com\` without your server being involved — VINR collects the
payment method, runs 3-D Secure if the issuer asks, and redirects back to your \`successUrl\` or \`cancelUrl\`.

The redirect is **not** proof of payment. Call \`GET /checkout/session/{id}/result\` from your server before you
fulfil the order. That call takes no API key — the session id in the path identifies the session — so keep the id
between your server and the customer's browser and never log it.

A session lives for 15 minutes. Its \`status\` moves \`created\` → \`in_progress\` → \`completed\`, or ends in
\`expired\`, \`canceled\` or \`failed\`. Start with the [Hosted checkout quickstart](/docs/payments/checkout).`,
        objects: [
          { schema: "Session", title: "The session object", text: "A hosted checkout session, as returned by every session operation." },
          { schema: "SessionResult", title: "The session result object", text: "The final outcome of a completed session — the amount and currency actually charged." },
          { schema: "CartItem", title: "The cart item object", text: "A line item shown on the payment page." },
          { schema: "Customer", title: "The customer object", text: "Your own customer reference, echoed back on the session." },
          { schema: "Address", title: "The address object" },
        ],
        ops: ["createSession", "getSessionResult"],
      },
      {
        slug: "payment-intents",
        title: "Payment intents",
        description: "The server-created intent an Elements form processes and confirms directly from the browser.",
        intro: `A **payment intent** backs an [Elements](/docs/payments/elements) payment. Your server creates it with your
API key and receives a per-intent RSA \`publicKey\`; your page passes the intent's \`id\` and \`publicKey\` to
\`new VinrSDK(...)\`, and Elements encrypts the card inside its iframe against that key. The browser then
submits the encrypted payload to \`POST /checkout/intent/{id}/process\` — no API key, the intent id in the path
is the credential — and, if the issuer requires 3DS, confirms the challenge with \`POST .../confirm\`.

The process call has **no idempotency guard**: a retried request is a second, independent attempt. Disable your
pay button once \`submit()\` has fired. See [Idempotency](/api-reference/idempotency).

Unlike the Payments API, the Checkout API uses real HTTP status codes and a single error envelope — see
[Errors](/api-reference/errors).`,
        objects: [
          { schema: "PaymentIntent", title: "The payment intent object" },
          { schema: "ProcessPaymentResult", title: "The process result object", text: "The outcome of submitting a payment method, including the next action when the shopper must complete a 3DS challenge." },
          { schema: "ConfirmPaymentResult", title: "The confirm result object" },
          { schema: "PaymentMethod", title: "The checkout payment method object", text: "The payment method submitted to `POST /checkout/intent/{id}/process`. Exactly one of `card`, `encryptedCard`, `googlePay` or `applePay` must be present." },
        ],
        ops: ["createPaymentIntent", "getPaymentIntent", "processPaymentIntent", "confirmPaymentIntent"],
      },
      {
        slug: "apple-pay",
        title: "Apple Pay merchant validation",
        description: "Obtain the Apple Pay merchant session your own Apple Pay button needs, using VINR's merchant identity.",
        intro: `When you build your own Apple Pay button on top of [Elements](/docs/payments/elements), Apple Pay JS asks
your page to validate the merchant. This endpoint proxies that request to Apple using **VINR's** Apple Pay merchant
identity and certificate, and returns the merchant session you pass to \`session.completeMerchantValidation()\`.

Your domain must be registered under VINR's merchant identity first — ask support. Hosted checkout calls this
endpoint itself; you never call it for that integration. See [Apple Pay](/docs/payments/payment-methods/apple-pay).`,
        objects: [
          { schema: "ApplePayMerchantSession", title: "The merchant session object", text: "Apple's merchant session, passed straight to Apple Pay JS." },
        ],
        ops: ["validateApplePayMerchant"],
      },
    ],
  },
  {
    id: "transactions",
    file: "transactions.yaml",
    label: "Transactions API",
    pages: [
      {
        slug: "transactions",
        title: "Transactions",
        description: "Find any payment VINR has processed — online or in person — and read its full record.",
        intro: `A **transaction** is the record VINR keeps of a payment, however it was taken: a direct Payments API call, a
hosted-checkout session, an Elements intent, or a card presented at a terminal. This API reads those records; the
Payments and Checkout APIs create them.

Two things to know before you build on it:

- **It cannot tell online channels apart.** \`channel\` is \`rest\` for a Payments API call, a hosted-checkout session and
  an Elements intent alike. \`terminal\` on the list (\`terminalId\` on the single read) is the reliable in-person signal.
- **No Checkout API response returns a \`transactionRef\`**, so there is no direct link from a session or intent id to a
  record here. Match by amount, currency and time, or keep your own mapping once you see the last four digits and RRN.

The list returns flat, display-ready strings; the single-record read returns the full record, with several status
fields as their **raw integer codes** — each field documents its code table below. The key you use must carry the
\`MANAGE\` surface; see [Authentication](/api-reference/authentication). Guide: [Find a payment](/docs/payments/operations/find-a-payment).`,
        objects: [
          { schema: "TransactionListItem", title: "The transaction list item object", text: "One row of `GET /transactions`: flat, display-ready strings." },
          { schema: "SingleTransactionResponse", title: "The transaction object", text: "The full record returned by `GET /transactions/{txRef}`. Status-like fields come back as raw integer codes; decode them with the tables on each field." },
          { schema: "TransactionState", title: "Transaction states", text: "The lifecycle state of a transaction, as a string on the list and as an integer code on the single read." },
          { schema: "TransactionType", title: "Transaction types", text: "What kind of row a transaction is." },
        ],
        ops: ["listTransactions", "getTransaction"],
      },
      {
        slug: "transaction-operations",
        title: "Capture, refund, reverse and review",
        description: "Act on a transaction you found: capture a hold taken at checkout, refund it after capture, reverse it before clearing, or decide a risk hold.",
        intro: `Once you hold a \`transactionRef\`, four operations act on it. They need the \`MANAGE\` surface and one of the roles
\`ADMIN\`, \`OPERATIONS\`, \`FINANCE\` or \`STORE_MANAGER\`; a key with the right surface but the wrong role gets a \`403\`.

- **Capture** — a hold taken at checkout. A hosted-checkout session or Elements intent created with \`captureMethod\`
  \`manual\` or \`estimated\` leaves an authorization open; capture it here, in full or in part, before it expires
  (the session result's \`authorization.expiresAt\` says when). A hold that is not captured is released.
- **Refund** — after capture. You send only the amount; VINR looks up the original payment method. The currency must
  match the original, and the running total of refunds can never exceed the approved amount.
- **Reverse** — before clearing. Voids all or part of an authorization; once the transaction has been submitted for
  clearing it can only be refunded (\`409\`).
- **Review** — moves a risk hold through a fixed one-way state machine (\`NONE → HELD → IN_REVIEW → RELEASED | REJECTED\`).

Capture, refund and reverse are **safe to retry**: an identical retry reaches the same outcome rather than a second
money movement. See [Idempotency](/api-reference/idempotency), [Capture later](/docs/payments/scenarios/capture),
[Refunds](/docs/payments/operations/refunds) and [Cancel and reverse](/docs/payments/operations/cancel-and-reverse).`,
        objects: [
          { schema: "PaymentOperationResponse", title: "The payment operation response object", text: "Returned by refund and reverse. `approved` is derived from `code` for you.", example: "paths./transactions/{txRef}/refund.post.responses.200.content.application/json.examples.approved.value" },
        ],
        ops: ["captureTransaction", "refundTransaction", "reverseTransaction", "reviewTransaction"],
      },
    ],
  },
  {
    id: "in-person",
    file: "in-person.yaml",
    label: "In-person API",
    pages: [
      {
        slug: "pos-transactions",
        title: "POS transactions",
        description: "Run a sale, pre-authorization, capture, refund or reversal on a terminal from your point-of-sale system.",
        intro: `A **POS transaction** is a request from your point-of-sale system to run one card operation on a terminal you cannot
reach directly. You call VINR; VINR reaches the terminal over the management channel it already holds open; the
terminal's answer comes back to you — held open on the same HTTP reply, by polling, or by a signed callback.

Two rules hold for every request:

- **A request is deliverable for three minutes and no longer.** A sale is not safely replayable hours later.
- **One in-flight request per terminal.** A second request while one is open is refused (\`TERMINAL_BUSY\`), not queued.

\`status\` is the *delivery* lifecycle, not the card outcome: an approved and a declined sale both land in
\`ANSWERED\`, and the card outcome is \`result.responseCode\` (\`"00"\` is approved). Treat \`EXPIRED\` (certainly no card
operation) and \`UNKNOWN\` (a card **may** have been charged) as different outcomes — never retry an \`UNKNOWN\` as a
failure. No money moves through this API; reconcile against clearing via the [Transactions API](/api-reference/transactions).

Guides: [Take a payment from your POS](/docs/payments/in-person/cloud-pos), [Get the result](/docs/payments/in-person/cloud-pos/results),
[Idempotency and retries](/docs/payments/in-person/cloud-pos/idempotency), [Statuses and refusals](/docs/payments/in-person/cloud-pos/statuses).`,
        objects: [
          { schema: "PosTransactionDocument", title: "The POS transaction object", text: "A POS transaction request and, once available, its outcome.", example: "paths./pos-transactions.post.responses.200.content.application/json.examples.answered.value" },
          { schema: "PosTransactionResult", title: "The result object", text: "The terminal's own outcome document, stored exactly as reported. `null` until the request reaches `ANSWERED`." },
          { schema: "PosTransactionOperation", title: "Operations", text: "The card operations a terminal can run." },
        ],
        ops: ["createPosTransaction", "getPosTransaction", "listPosTransactions", "createPosTransactionViva"],
      },
      {
        slug: "pos-callbacks",
        title: "POS callbacks",
        description: "The signed POST VINR sends to your URL when a POS transaction reaches a final state.",
        intro: `Supply a \`callbackUrl\` on \`POST /pos-transactions\` and VINR delivers the outcome to you instead of holding the
connection open — as soon as the request reaches \`ANSWERED\`, and equally \`EXPIRED\` or \`UNKNOWN\`, so you never
have to poll to learn that a transaction went nowhere.

Three properties shape your handler:

- **A request can settle twice.** A silent terminal settles \`UNKNOWN\` at its deadline; if it then reports late, the
  corrected \`ANSWERED\` outcome is sent as a second callback for the same \`requestId\`. The last callback wins.
- **Delivery is at-least-once.** Treat a repeat for a \`requestId\` you have already processed as a no-op.
- **Every delivery is signed.** Verify \`X-Brik-Signature\` (HMAC-SHA256 over \`t + "." + raw body\`) before trusting the body.

Callbacks must be enabled on the environment you target; otherwise the create call is refused with
\`CALLBACKS_NOT_CONFIGURED\`. Guide: [Verify callbacks](/docs/payments/in-person/cloud-pos/callbacks).`,
        objects: [],
        webhooks: ["posTransactionCallback"],
        ops: [],
      },
      {
        slug: "locations",
        title: "Locations",
        description: "The shops or sites under an account — where terminals stand.",
        intro: `A **location** is a shop or site under your account. Terminals belong to a location, inherit its country, and
compose their payment settings from the account defaults narrowed per location. Create at least one location before
enrolling a terminal; the first location also seeds your account-level terminal settings.

Guide: [Locations](/docs/payments/in-person/setup/locations).`,
        objects: [
          { schema: "Location", title: "The location object", example: "paths./accounts/{accountId}/locations.post.requestBody.content.application/json.examples.storeFront.value" },
        ],
        ops: ["listLocations", "createLocation", "getLocation", "updateLocation", "deleteLocation"],
      },
      {
        slug: "terminals",
        title: "Terminals",
        description: "The physical payment terminals at a location, how a new one is put into service, and its per-device settings.",
        intro: `A **terminal** is a physical payment device at a location. Its record describes the device's own shape — TID, serial
numbers, card-network capability profile — while the operator settings that change how it takes payments
(cloud POS on/off, acceptance profile, allowed merchant category codes) have their own \`PATCH\` routes.

Putting a device into service is two steps: create the terminal record, then mint an activation code with
\`POST .../activate-device\` and enter it on the device. For stock you already hold, \`POST .../manual-enrollments\`
does both in one call and returns the device API key once.

Address a terminal by its \`terminalId\` or by the serial number printed on the box — never both, never neither.
Guides: [Add and manage terminals](/docs/payments/in-person/setup/terminals), [Activate a terminal](/docs/payments/in-person/setup/activate).`,
        objects: [
          { schema: "TerminalRecord", title: "The terminal object", example: "paths./accounts/{accountId}/locations/{locationId}/terminals.post.requestBody.content.application/json.examples.checkoutCounter.value" },
          { schema: "TerminalProfile", title: "The terminal profile object", text: "The card-network capability profile, sent once at creation and read back on every response." },
        ],
        ops: [
          "listAccountTerminals",
          "listTerminals",
          "createTerminal",
          "manuallyEnrollTerminal",
          "getTerminal",
          "updateTerminal",
          "renameTerminal",
          "deleteTerminal",
          "moveTerminal",
          "setTerminalExternalPos",
          "setTerminalAcceptanceProfile",
          "setTerminalAllowedMccs",
          "activateDevice",
        ],
      },
      {
        slug: "terminal-settings",
        title: "Terminal settings",
        description: "Payment settings composed onto a terminal at account level and narrowed per location.",
        intro: `**Terminal settings** control how your terminals behave: language, currency, receipts, timeouts, tips and cashback,
contactless limits, which transaction types and card schemes are enabled. They are set once at **account** level and
overridden sparsely per **location**; a device reads the composed result (\`terminal ?? location ?? account\`).

The account document is a full replacement (\`PUT\`); the location document is a sparse patch where an explicit \`null\`
clears an override so the location inherits again. Guide: [Terminal settings](/docs/payments/in-person/setup/settings).`,
        objects: [
          { schema: "AccountTerminalSettings", title: "The account terminal settings object", example: "paths./accounts/{accountId}/terminal-settings.put.requestBody.content.application/json.examples.retailDefaults.value" },
          { schema: "LocationTerminalSettings", title: "The location terminal settings object", text: "The same fields as the account document, every one an optional override — absent means inherit." },
        ],
        ops: [
          "getAccountTerminalSettings",
          "updateAccountTerminalSettings",
          "getLocationTerminalSettings",
          "updateLocationTerminalSettings",
          "deleteLocationTerminalSettings",
        ],
      },
      {
        slug: "terminal-users",
        title: "Terminal users",
        description: "The supervisors and cashiers who sign in on a location's terminals.",
        intro: `**Terminal users** are the operators who sign in on a location's terminals with a user id and a 4-digit PIN. They are
separate from your dashboard users. The list is replaced whole on every write, and PINs are returned in the clear on
every read — treat the response as sensitive. Guide: [Terminal users](/docs/payments/in-person/setup/terminal-users).`,
        objects: [
          { schema: "LocationTerminalUser", title: "The terminal user object" },
        ],
        ops: ["getLocationTerminalUsers", "updateLocationTerminalUsers"],
      },
    ],
  },
];
