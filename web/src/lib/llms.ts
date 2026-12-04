/**
 * /llms.txt (https://llmstxt.org): a Markdown overview of the site for language models.
 *
 * Built from CMS content only – titles, short texts, SEO descriptions and the contact settings that
 * the pages show anyway – so it never says anything about the company the site does not say.
 * Pages hidden from the sitemap stay out of it too.
 */
import { isHomePage, isJobPage, isServiceIndexPage, isServicePage, type Navigation, type PageData, type Settings } from "@/lib/types";
import { pathFromHtmlUrl } from "@/lib/wagtail";

/** One line, no Markdown that could break the list. */
function oneLine(text: string | null | undefined): string {
  return (text ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

/** The short text (teaser/intro) first: the SEO descriptions end in calls to action. */
function description(page: PageData): string {
  const own = "teaser" in page ? page.teaser : "intro" in page ? page.intro : "";
  return oneLine(own || page.meta.search_description);
}

function link(page: PageData, siteUrl: string): string {
  const url = new URL(pathFromHtmlUrl(page.meta.html_url), siteUrl).href;
  const text = description(page);
  return `- [${oneLine(page.title)}](${url})${text ? `: ${text}` : ""}`;
}

export function buildLlmsTxt(pages: PageData[], settings: Settings, nav: Navigation, siteUrl: string): string {
  const visible = pages.filter((p) => !p.hide_from_sitemap);
  const home = visible.find(isHomePage);
  const { contact, site } = settings;
  const out: string[] = [];

  out.push(`# ${oneLine(contact.company_name) || oneLine(home?.title) || new URL(siteUrl).hostname}`, "");
  const summary = oneLine(site.footer_text || home?.meta.search_description);
  if (summary) out.push(`> ${summary}`, "");

  const address = [contact.street, [contact.postal_code, contact.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const facts = [
    address && `Anschrift: ${address}`,
    contact.service_area && `Einsatzgebiet: ${oneLine(contact.service_area)}`,
    contact.phone && `Telefon: ${contact.phone}`,
    contact.email && `E-Mail: ${contact.email}`,
  ].filter(Boolean);
  if (facts.length) out.push(...facts.map((f) => `- ${f}`), "");

  // Categories in menu order; each with its services in page-tree order.
  const categories = visible.filter(isServiceIndexPage);
  const menuOrder = new Map(nav.items.map((item, i) => [item.href, i]));
  const rank = (p: PageData) => menuOrder.get(pathFromHtmlUrl(p.meta.html_url)) ?? Number.MAX_SAFE_INTEGER;
  categories.sort((a, b) => rank(a) - rank(b));
  const services = visible.filter(isServicePage);
  if (categories.length || services.length) {
    out.push("## Leistungen", "");
    for (const category of categories) {
      const path = pathFromHtmlUrl(category.meta.html_url);
      out.push(link(category, siteUrl));
      for (const service of services.filter((s) => s.category?.href === path)) out.push(`  ${link(service, siteUrl)}`);
    }
    const categoryPaths = new Set(categories.map((c) => pathFromHtmlUrl(c.meta.html_url)));
    for (const service of services.filter((s) => !s.category || !categoryPaths.has(s.category.href))) out.push(link(service, siteUrl));
    out.push("");
  }

  const jobs = visible.filter(isJobPage);
  if (jobs.length) out.push("## Stellenangebote", "", ...jobs.map((j) => link(j, siteUrl)), "");

  // Pages linked from the footer (Impressum, Datenschutz, AGB …) go to "Optional", the section
  // the llms.txt format marks as skippable.
  const footerPaths = new Set(site.footer_links.filter((l) => !l.external).map((l) => l.href));
  const others = visible.filter((p) => !isHomePage(p) && !isServiceIndexPage(p) && !isServicePage(p) && !isJobPage(p));
  others.sort((a, b) => rank(a) - rank(b));
  const isFooter = (p: PageData) => footerPaths.has(pathFromHtmlUrl(p.meta.html_url));
  const company = others.filter((p) => !isFooter(p));
  const optional = others.filter(isFooter);
  if (company.length) out.push("## Unternehmen", "", ...company.map((p) => link(p, siteUrl)), "");
  if (optional.length) out.push("## Optional", "", ...optional.map((p) => link(p, siteUrl)), "");

  return out.join("\n");
}
