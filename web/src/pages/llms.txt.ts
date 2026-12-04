import type { APIRoute } from "astro";
import { buildLlmsTxt } from "@/lib/llms";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";
import { getAllPages, getNavigation, getSettings } from "@/lib/wagtail";

// Like robots.txt: only the live site describes itself. Staging (PUBLIC_ALLOW_INDEXING != "true")
// gets a stub, so nothing that reads it picks up the staging domain as the company's address.
const STAGING = "# Testumgebung\n\nDiese Adresse ist eine nicht öffentliche Testumgebung.\n";

export const GET: APIRoute = async () => {
  const body = ALLOW_INDEXING
    ? buildLlmsTxt(...(await Promise.all([getAllPages(), getSettings(), getNavigation()])), SITE_URL)
    : STAGING;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
