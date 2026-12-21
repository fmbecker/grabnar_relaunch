import type { APIRoute } from "astro";
import { SITE_URL } from "@/lib/site";
import { getAllPages, pathFromHtmlUrl } from "@/lib/wagtail";

/**
 * Sitemap, written here instead of by @astrojs/sitemap, for one reason: `lastmod`.
 *
 * The integration lists the built routes and knows nothing about them, so every entry was a bare
 * <loc>. A crawler then cannot tell which page changed since its last visit and either refetches
 * everything or nothing - and the sitemap is read: GPTBot, ClaudeBot, OAI-SearchBot and
 * PerplexityBot fetched /sitemap-index.xml 104 times in the four weeks to 21.12.2026, more often
 * than any page except the home page.
 *
 * The date comes from Wagtail's own last_published_at, which the API already sends with every
 * page (BasePage.api_fields), so publishing a page is what moves it. Pages are the whole sitemap:
 * the integration's output held exactly the 33 CMS pages and nothing else.
 */

/** W3C datetime, seconds precision - DRF sends microseconds, which no crawler needs. */
function lastmod(iso: string | null): string | null {
  if (!iso) return null;
  const t = new Date(iso);
  return isNaN(t.getTime()) ? null : t.toISOString().replace(/\.\d+Z$/, "Z");
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const GET: APIRoute = async () => {
  // hide_from_sitemap ("Nicht in Sitemap aufnehmen" im CMS) setzt bisher nur noindex auf der
  // Seite und schließt sie aus llms.txt aus; @astrojs/sitemap kannte das Feld nicht und nahm die
  // Seite trotzdem auf. Hier zählt es.
  const pages = (await getAllPages()).filter((page) => !page.hide_from_sitemap);
  const urls = pages
    .map((page) => {
      const loc = new URL(pathFromHtmlUrl(page.meta.html_url), SITE_URL).href;
      const mod = lastmod(page.last_published_at);
      return `  <url><loc>${esc(loc)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ""}</url>`;
    })
    .sort()
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
