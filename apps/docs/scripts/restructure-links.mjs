/**
 * Rewrite /docs links that still use the pre-restructure paths (as docs.vinr.com
 * and the OpenAPI descriptions do) to the current site structure.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const RESTRUCTURE = JSON.parse(fs.readFileSync(path.join(here, "..", "lib", "restructure-redirects.json"), "utf8"));

/** "/docs/old/path" → "/docs/new/path" (unchanged when the page did not move). */
export function remapUrl(url) {
  return RESTRUCTURE[url.replace(/\/$/, "")] ?? url;
}

export function remapDocLinks(text) {
  return text.replace(/(\/docs(?:\/[A-Za-z0-9._~-]+)*)(?=[#?)"'\s`<]|$)/g, (m, u) => remapUrl(u));
}

/** Content-relative path ("online-payments/elements") → its new relative path. */
/** docs.vinr.com pages whose place is taken by a landing page of ours. */
const IMPORT_OVERRIDES = { "get-started": "get-started/how-payments-work" };

export function remapRel(rel) {
  if (IMPORT_OVERRIDES[rel]) return IMPORT_OVERRIDES[rel];
  const to = remapUrl("/docs/" + rel);
  return to.replace(/^\/docs\/?/, "");
}
