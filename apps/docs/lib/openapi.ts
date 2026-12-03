import { createOpenAPI } from "fumadocs-openapi/server";

// The real VINR API documents (same files the Stripe-style /api-reference pages
// are generated from — see scripts/generate-api-reference.mjs). This source
// backs the raw spec browser at /api/*.
export const openapi = createOpenAPI({
  input: [
    "./openapi/payments.yaml",
    "./openapi/checkout.yaml",
    "./openapi/transactions.yaml",
    "./openapi/in-person.yaml",
  ],
});
