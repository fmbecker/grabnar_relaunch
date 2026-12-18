import type { APIRoute } from "astro";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";

/**
 * Content Signals (https://contentsignals.org): what AI systems may do with content they have
 * fetched. Three signals, each yes or no – search (index, link, short excerpt), ai-input (feed
 * into a model, e.g. to answer a question) and ai-train (train or fine-tune a model).
 *
 * This is a statement by the rights holder, not a technical barrier: nothing here stops a crawler,
 * and following it is voluntary. What it does do is put the reservation in machine-readable form,
 * which is what § 44b Abs. 3 UrhG asks for.
 *
 * The values below are the company's decision, not a technical setting. Changing one means
 * changing what the company permits, so the line stays here, in plain sight, rather than in a
 * configuration file.
 */
const CONTENT_SIGNAL = "search=yes, ai-input=yes, ai-train=no";

// Staging (PUBLIC_ALLOW_INDEXING != "true") blocks everything; every page also carries
// <meta name="robots" content="noindex"> and Nginx adds X-Robots-Tag (deploy/nginx/).
const INDEXED = `User-agent: *
# Nutzung dieses Inhalts durch KI-Systeme: https://contentsignals.org
Content-Signal: ${CONTENT_SIGNAL}
Allow: /
Disallow: /preview/
Disallow: /admin/
Sitemap: ${new URL("/sitemap-index.xml", SITE_URL)}
`;

const BLOCKED = `User-agent: *
Disallow: /
`;

export const GET: APIRoute = () =>
  new Response(ALLOW_INDEXING ? INDEXED : BLOCKED, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
