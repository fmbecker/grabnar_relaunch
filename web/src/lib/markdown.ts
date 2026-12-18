/**
 * A Markdown rendering of every page, served under the same URL when the request asks for
 * `Accept: text/markdown` (deploy/nginx/site.conf). An agent then reads the page text without
 * wading through the markup, and /llms.txt keeps doing what it does: pointing at the pages.
 *
 * Built from the same API data and in the same order as components/PageContent.astro, so the
 * Markdown says what the page says. That is the whole point – different content per Accept header
 * would be cloaking, not content negotiation.
 *
 * Both converters below throw on anything they do not know instead of dropping it silently. A new
 * block type or a new tag in the rich text then breaks the build, where it is cheap to notice,
 * rather than quietly shortening a page nobody reads in this form.
 */
import {
  isHomePage,
  isJobPage,
  isServiceIndexPage,
  isServicePage,
  isStandardPage,
  type ApiLink,
  type Block,
  type HeroValue,
  type PageData,
  type ServiceSummary,
  type Settings,
} from "@/lib/types";
import { pathFromHtmlUrl } from "@/lib/wagtail";

/** Tags Wagtail's rich text actually produces here; checked against the live content. */
const INLINE = new Set(["a", "b", "strong", "i", "em", "br"]);
const BLOCK = new Set(["p", "h2", "h3", "h4", "ul", "ol", "li"]);

export class MarkdownError extends Error {}

function absolute(href: string, siteUrl: string): string {
  // mailto: and tel: have no host to resolve against and must stay as they are.
  return /^[a-z]+:/i.test(href) ? href : new URL(href, siteUrl).href;
}

/** Markdown's own markers, where they would otherwise be read as formatting. */
function escape(text: string): string {
  return text.replace(/([\\`*_[\]])/g, "\\$1");
}

function decode(text: string): string {
  const named: Record<string, string> = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", shy: "",
  };
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => named[name.toLowerCase()] ?? whole);
}

/**
 * Rich text HTML to Markdown. Written out rather than taken from a library: the input is
 * Wagtail's own editor output, a handful of tags, and a converter for the general case would be a
 * dependency that nobody reads. Unknown tags raise MarkdownError.
 */
export function richTextToMarkdown(html: string, siteUrl: string): string {
  for (const tag of html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g)) {
    const name = tag[1].toLowerCase();
    if (!INLINE.has(name) && !BLOCK.has(name)) {
      throw new MarkdownError(`rich text: unhandled tag <${name}>`);
    }
  }

  const inline = (fragment: string): string =>
    decode(
      fragment
        .replace(/<br\s*\/?>/gi, "  \n")
        .replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gis, (_, href: string, label: string) =>
          `[${escape(decode(label.replace(/<[^>]*>/g, "")))}](${absolute(href, siteUrl)})`)
        .replace(/<\/?(b|strong)>/gi, "**")
        .replace(/<\/?(i|em)>/gi, "*")
        .replace(/<[^>]*>/g, ""),
    ).trim();

  const out: string[] = [];
  let list: "ul" | "ol" | null = null;
  let item = 0;

  // One pass over the block-level tags; the rich text is flat, so no nesting to track.
  //
  // `ul` and `ol` are deliberately NOT in the first group. With them in it, the first branch
  // matched a whole <ul>…</ul> in one go, the loop skipped it as a wrapper, and every bullet in
  // it was lost – silently, because the result still looked like Markdown. They are matched by
  // the second and third branch instead, as the opening and closing tag they are, and the <li>
  // in between are then seen one by one.
  const pattern = /<(p|h2|h3|h4|li)\b[^>]*>([\s\S]*?)<\/\1>|<(ul|ol)\b[^>]*>|<\/(ul|ol)>/gi;
  for (const m of html.matchAll(pattern)) {
    const open = (m[3] ?? "").toLowerCase();
    const close = (m[4] ?? "").toLowerCase();
    if (open === "ul" || open === "ol") {
      list = open as "ul" | "ol";
      item = 0;
      continue;
    }
    if (close) {
      list = null;
      continue;
    }
    const tag = (m[1] ?? "").toLowerCase();
    const text = inline(m[2] ?? "");
    if (!text) continue;
    if (tag === "li") {
      item += 1;
      out.push(list === "ol" ? `${item}. ${text}` : `- ${text}`);
    } else if (tag === "p") {
      out.push("", text, "");
    } else {
      out.push("", `${"#".repeat(Number(tag[1]))} ${text}`, "");
    }
  }
  return out.join("\n");
}

/** The home page's stage. Its own field in the API, not one of the body blocks. */
function heroToMarkdown(hero: HeroValue, siteUrl: string): string[] {
  const out: string[] = [];
  if (hero.motto) out.push(`*${escape(hero.motto)}*`, "");
  out.push(`# ${escape(hero.headline)}`, "");
  if (hero.subline) out.push(escape(hero.subline), "");
  if (hero.links.length) out.push(hero.links.map((l) => linkLine(l, siteUrl)).join(" · "));
  return out;
}

function linkLine(link: ApiLink, siteUrl: string): string {
  return `[${escape(link.label)}](${absolute(link.href, siteUrl)})`;
}

function serviceLines(services: ServiceSummary[], siteUrl: string): string[] {
  return services.map((s) => {
    const teaser = s.teaser ? `: ${escape(s.teaser)}` : "";
    return `- [${escape(s.title)}](${absolute(s.href, siteUrl)})${teaser}`;
  });
}

/** One block. Every type of types.ts is handled; an unknown one raises MarkdownError. */
function blockToMarkdown(block: Block, siteUrl: string): string[] {
  const out: string[] = [];
  const heading = (text: string) => (text ? out.push(`## ${escape(text)}`, "") : undefined);

  switch (block.type) {
    case "rich_text":
      out.push(richTextToMarkdown(block.value.text, siteUrl).trim());
      break;
    case "text_image":
      heading(block.value.heading);
      out.push(richTextToMarkdown(block.value.text, siteUrl).trim());
      if (block.value.link) out.push("", linkLine(block.value.link, siteUrl));
      break;
    case "service_grid":
      heading(block.value.heading);
      if (block.value.intro) out.push(escape(block.value.intro), "");
      out.push(...serviceLines(block.value.services, siteUrl));
      break;
    case "feature_list":
      heading(block.value.heading);
      for (const f of block.value.features) out.push(`- **${escape(f.title)}**: ${escape(f.text)}`);
      break;
    case "facts":
      out.push(block.value.items.map((i) => escape(i)).join(" · "));
      break;
    case "stats":
      for (const s of block.value.stats) out.push(`- **${escape(s.value)}** ${escape(s.label)}`);
      break;
    case "testimonial":
      out.push(`> ${escape(block.value.quote)}`, ">", `> — ${escape([block.value.name, block.value.company].filter(Boolean).join(", "))}`);
      break;
    case "faq":
      heading(block.value.heading);
      for (const i of block.value.items) {
        out.push(`### ${escape(i.question)}`, "", richTextToMarkdown(i.answer, siteUrl).trim(), "");
      }
      break;
    case "cta":
      heading(block.value.heading);
      if (block.value.text) out.push(escape(block.value.text), "");
      out.push(linkLine(block.value.link, siteUrl));
      if (block.value.style === "contact" && block.value.phone) out.push("", `Telefon: ${escape(block.value.phone)}`);
      break;
    case "contact_form":
      heading(block.value.heading);
      if (block.value.intro) out.push(escape(block.value.intro), "");
      // The form itself cannot be filled in from Markdown; the page it sits on is what to say.
      out.push(`Formular auf der Seite: ${block.value.variant === "application" ? "Bewerbung" : "Kontaktanfrage"}.`);
      break;
    case "job_list":
      heading(block.value.heading);
      out.push(...(block.value.jobs.length
        ? block.value.jobs.map((j) => `- [${escape(j.title)}](${absolute(j.href, siteUrl)}): ${escape(j.teaser)}`)
        : [escape(block.value.empty_text)]));
      break;
    case "job_embed":
      heading(block.value.heading);
      if (block.value.intro) out.push(escape(block.value.intro), "");
      out.push(`Stellenportal von ${escape(block.value.provider)}: ${block.value.url}`);
      break;
    case "map":
      heading(block.value.heading);
      break;
    case "gallery":
      heading(block.value.heading);
      for (const image of block.value.images) if (image.alt) out.push(`- ${escape(image.alt)}`);
      break;
    case "certificate":
      heading(block.value.heading);
      if (block.value.text) out.push(escape(block.value.text), "");
      if (block.value.url) out.push(`Zertifikat: ${block.value.url}`);
      break;
    default: {
      // Exhaustive: adding a block type without a case here fails to compile, and at runtime here.
      const unknown: never = block;
      throw new MarkdownError(`unhandled block type ${JSON.stringify((unknown as Block).type)}`);
    }
  }
  return out;
}

function blocks(list: Block[], siteUrl: string): string[] {
  return list.flatMap((b) => [...blockToMarkdown(b, siteUrl), ""]);
}

/** The whole page, in the order components/PageContent.astro renders it. */
export function pageToMarkdown(page: PageData, settings: Settings, siteUrl: string): string {
  const url = new URL(pathFromHtmlUrl(page.meta.html_url), siteUrl).href;
  const out: string[] = [];

  if (isHomePage(page)) {
    out.push(...heroToMarkdown(page.hero[0].value, siteUrl), "", ...blocks(page.body, siteUrl));
  } else {
    out.push(`# ${escape(page.title)}`, "");
    if (isServicePage(page)) {
      out.push(escape(page.teaser), "");
      const parent = page.category;
      if (parent) out.push(`Kategorie: [${escape(parent.title)}](${absolute(parent.href, siteUrl)})`, "");
      out.push(...blocks(page.body, siteUrl));
      if (page.related.length) out.push("## Passt auch dazu", "", ...serviceLines(page.related, siteUrl), "");
    } else if (isJobPage(page)) {
      out.push(
        `- Ort: ${escape(page.location)}`,
        `- Art: ${escape(page.employment_type_label)}`,
        `- Beginn: ${escape(page.start_date)}`,
        ...(page.salary_note ? [`- Vergütung: ${escape(page.salary_note)}`] : []),
        "",
        escape(page.teaser),
        "",
        "## Ihre Aufgaben", "", richTextToMarkdown(page.tasks, siteUrl).trim(), "",
        "## Das bringen Sie mit", "", richTextToMarkdown(page.requirements, siteUrl).trim(), "",
        ...(page.benefits ? ["## Wir bieten", "", richTextToMarkdown(page.benefits, siteUrl).trim(), ""] : []),
      );
    } else if (isStandardPage(page) || isServiceIndexPage(page)) {
      if (page.intro) out.push(escape(page.intro), "");
      out.push(...blocks(page.body, siteUrl));
    } else {
      // Exhaustive like the block switch: a new page type fails to compile here.
      const unknown: never = page;
      throw new MarkdownError(`unhandled page type ${JSON.stringify((unknown as PageData).meta.type)}`);
    }
  }

  out.push("---", "", `Quelle: ${url}`, `Anbieter: ${escape(settings.contact.company_name)}`);
  // Collapse the runs of blank lines the block list leaves behind.
  return out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+/, "") + "\n";
}
