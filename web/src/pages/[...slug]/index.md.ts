/**
 * /<pfad>/index.md – the Markdown twin of every page. Nginx serves it under the page's own URL
 * when the request asks for text/markdown (deploy/nginx/site.conf); the file stays reachable
 * directly as well, which is what makes it testable with a plain browser.
 *
 * Same paths as [...slug].astro, from the same data: whatever that route renders as HTML, this
 * one writes as Markdown.
 */
import type { APIRoute } from "astro";
import { pageToMarkdown } from "@/lib/markdown";
import { ALLOW_INDEXING, SITE_URL } from "@/lib/site";
import { getAllPages, getSettings, normalizePage, pathFromHtmlUrl } from "@/lib/wagtail";
import type { PageData } from "@/lib/types";

export async function getStaticPaths() {
  const pages = await getAllPages();
  return pages.map((page) => {
    const path = pathFromHtmlUrl(page.meta.html_url);
    const slug = path === "/" ? undefined : path.replace(/^\/|\/$/g, "");
    return { params: { slug }, props: { page: normalizePage(page) } };
  });
}

export const GET: APIRoute = async ({ props }) => {
  const { page } = props as { page: PageData };
  const settings = await getSettings();
  // Like llms.txt and robots.txt: only the live site describes itself, so a test environment
  // cannot be mistaken for the company's own pages.
  const body = ALLOW_INDEXING
    ? pageToMarkdown(page, settings, SITE_URL)
    : "# Testumgebung\n\nDiese Adresse ist eine nicht öffentliche Testumgebung.\n";
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
};
