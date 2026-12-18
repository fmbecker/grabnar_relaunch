/**
 * Block contract with cms/blocks/blocks.py.
 * Every block type here has exactly one component in src/components/blocks/.
 */

export interface Rendition {
  url: string;
  width: number;
  height: number;
}

/**
 * Which rendition set a `<Picture>` draws from. One set = one aspect ratio, because a
 * srcset must never mix ratios: the browser picks by viewport and pixel density, so the
 * visible crop would otherwise change between devices.
 * Contract with cms/blocks/images.py: RENDITION_SETS.
 */
export type ImageShape = "card" | "stage";

export interface ApiImage {
  id: number;
  title: string;
  alt: string;
  width: number;
  height: number;
  renditions: {
    /** 4:3, small to large – images inside a box in the flow. */
    card: Rendition[];
    /** 2:1, small to large – stages an image covers edge to edge. */
    stage: Rendition[];
    /** Uncropped, for opening a gallery image on its own. Never a srcset candidate. */
    full: Rendition;
  };
}

export interface ApiLink {
  label: string;
  href: string;
  external: boolean;
  style: "primary" | "secondary" | "link";
}

export interface ServiceSummary {
  title: string;
  href: string;
  teaser: string;
  icon: string;
  image: ApiImage | null;
  /** Only for categories (ServiceIndexPage): the services below it. */
  children?: { title: string; href: string }[];
}

export type EmploymentType = "FULL_TIME" | "PART_TIME" | "MINI_JOB" | "TEMPORARY" | "APPRENTICE";

export interface JobSummary {
  id: number;
  title: string;
  href: string;
  location: string;
  employment_type: EmploymentType;
  employment_type_label: string;
  start_date: string;
  teaser: string;
  valid_through: string | null;
}

// ---- Blocks ---------------------------------------------------------------

export interface HeroValue {
  /** Short quote above the headline (without quotation marks); "" = none. */
  motto: string;
  headline: string;
  subline: string;
  image: ApiImage | null;
  links: ApiLink[];
}

export interface RichTextValue {
  /** rich text HTML */
  text: string;
  /** "plain" = flowing text, "highlight" = own surface with the heading beside it */
  variant: "plain" | "highlight";
}

export interface TextImageValue {
  heading: string;
  text: string; // rich text HTML
  image: ApiImage;
  image_position: "left" | "right";
  link: ApiLink | null;
}

export interface ServiceGridValue {
  heading: string;
  intro: string;
  /** "categories" = tiles for ServiceIndexPages (with children), "services" = ServicePages */
  kind: "categories" | "services";
  services: ServiceSummary[];
}

export interface FeatureListValue {
  heading: string;
  features: { icon: string; title: string; text: string }[];
}

/** FactsBlock: "{anzahl}" is already replaced by the API. */
export interface FactsValue {
  items: string[];
}

export interface StatsValue {
  stats: { value: string; label: string }[];
}

export interface TestimonialValue {
  quote: string;
  name: string;
  company: string;
}

export interface FaqValue {
  heading: string;
  items: { question: string; answer: string }[];
}

export interface CtaValue {
  heading: string;
  text: string;
  link: ApiLink;
  /** "contact" = closing band with phone number, "career" = careers teaser */
  style: "contact" | "career";
  /** Optional; without it the text takes the full width */
  image: ApiImage | null;
  /** Which side the image sits on, as in TextImageValue */
  image_position: "left" | "right";
  /** From the contact settings (added by the API). */
  phone: string;
}

export interface ContactFormValue {
  heading: string;
  intro: string;
  variant: "contact" | "application";
  success_message: string;
}

export interface JobListValue {
  heading: string;
  show_filter: boolean;
  empty_text: string;
  jobs: JobSummary[];
}

/** JobEmbedBlock (cms/blocks/blocks.py): job ads from the external applicant portal (iframe after a click). */
export interface JobEmbedValue {
  heading: string;
  intro: string;
  /** Provider name for the privacy notice, e.g. "Europersonal". */
  provider: string;
  /** https URL, host checked against JOB_EMBED_ALLOWED_HOSTS in the CMS. */
  url: string;
  host: string;
  /** iframe height in px (400–4000). */
  height: number;
}

export interface MapValue {
  heading: string;
  zoom: number;
}

export interface GalleryValue {
  heading: string;
  images: ApiImage[];
}

export type Block =
  | { type: "facts"; id: string; value: FactsValue }
  | { type: "rich_text"; id: string; value: RichTextValue }
  | { type: "text_image"; id: string; value: TextImageValue }
  | { type: "service_grid"; id: string; value: ServiceGridValue }
  | { type: "feature_list"; id: string; value: FeatureListValue }
  | { type: "stats"; id: string; value: StatsValue }
  | { type: "testimonial"; id: string; value: TestimonialValue }
  | { type: "faq"; id: string; value: FaqValue }
  | { type: "cta"; id: string; value: CtaValue }
  | { type: "contact_form"; id: string; value: ContactFormValue }
  | { type: "job_list"; id: string; value: JobListValue }
  | { type: "job_embed"; id: string; value: JobEmbedValue }
  | { type: "map"; id: string; value: MapValue }
  | { type: "gallery"; id: string; value: GalleryValue }
  | { type: "certificate"; id: string; value: CertificateValue };

/** CertificateBlock (cms/blocks/blocks.py): seal comes from the site settings, null until uploaded. */
export interface CertificateValue {
  heading: string;
  text: string;
  seal: LogoImage | null;
  /** Link to the certificate (site settings "Link zum Zertifikat"), "" = none. */
  url: string;
  document_url: string;
}

export type BlockType = Block["type"];

// ---- Pages ----------------------------------------------------------------

export type PageType =
  | "home.HomePage"
  | "home.StandardPage"
  | "services.ServiceIndexPage"
  | "services.ServicePage"
  | "jobs.JobIndexPage"
  | "jobs.JobPage";

export interface PageMeta {
  type: PageType;
  detail_url: string;
  html_url: string;
  slug: string;
  show_in_menus: boolean;
  seo_title: string;
  search_description: string;
  first_published_at: string | null;
  parent?: { id: number; meta: { type: string; html_url: string }; title: string } | null;
}

export interface BasePageData {
  id: number;
  meta: PageMeta;
  title: string;
  og_image: ApiImage | null;
  hide_from_sitemap: boolean;
  last_published_at: string | null;
}

export interface HomePageData extends BasePageData {
  meta: PageMeta & { type: "home.HomePage" };
  hero: { type: "hero"; id: string; value: HeroValue }[];
  body: Block[];
}

export interface StandardPageData extends BasePageData {
  meta: PageMeta & { type: "home.StandardPage" | "jobs.JobIndexPage" };
  intro: string;
  body: Block[];
}

/** Service category (cms/services/models.py: ServiceIndexPage). Rendered like a standard page, plus an optional header image. */
export interface ServiceIndexPageData extends BasePageData {
  meta: PageMeta & { type: "services.ServiceIndexPage" };
  icon: string;
  teaser: string;
  /** "Titelbild" in the CMS: shown in the page header and on the category tile. */
  hero_image: ApiImage | null;
  intro: string;
  body: Block[];
}

export interface ServicePageData extends BasePageData {
  meta: PageMeta & { type: "services.ServicePage" };
  icon: string;
  teaser: string;
  hero_image: ApiImage | null;
  body: Block[];
  related: ServiceSummary[];
  /** Parent category (ServiceIndexPage). */
  category: { title: string; href: string } | null;
}

export interface JobPageData extends BasePageData {
  meta: PageMeta & { type: "jobs.JobPage" };
  location: string;
  employment_type: EmploymentType;
  employment_type_label: string;
  start_date: string;
  teaser: string;
  tasks: string;
  requirements: string;
  benefits: string;
  salary_note: string;
  valid_through: string | null;
  show_apply_form: boolean;
  first_published_at: string | null;
}

export type PageData = HomePageData | StandardPageData | ServiceIndexPageData | ServicePageData | JobPageData;

// ---- Settings / navigation -----------------------------------------------

export interface ContactSettings {
  company_name: string;
  /** Short form as used in page titles; "" = not set. */
  short_name: string;
  street: string;
  postal_code: string;
  city: string;
  phone: string;
  fax: string;
  email: string;
  opening_hours: string[];
  latitude: number | null;
  longitude: number | null;
  service_area: string;
}

export interface LogoImage {
  url: string;
  url2x: string;
  width: number;
  height: number;
  alt: string;
}

/** Site-wide certification seal (cms/site_settings: SiteSettings.certificate_api). */
export interface CertificateSettings {
  label: string;
  seal: LogoImage;
  /** Link to the certificate (site settings "Link zum Zertifikat"), "" = none. */
  url: string;
  document_url: string;
}

export interface AnalyticsSettings {
  provider: "umami";
  script_url: string;
  website_id: string;
  host_url: string;
  /** Comma-separated hostnames; empty = count everywhere. */
  domains: string;
  performance: boolean;
  do_not_track: boolean;
}

export interface SiteSettings {
  logo: LogoImage | null;
  /** White logo for blue surfaces (null = not uploaded; fall back to `logo`). */
  logo_inverse: LogoImage | null;
  tagline: string;
  footer_text: string;
  /** Dimmed tower pattern behind the footer */
  footer_pattern: boolean;
  default_og_image: ApiImage | null;
  footer_links: { label: string; href: string; external: boolean }[];
  social_links: { platform: string; url: string }[];
  /** Certification seal for the footer (null = not uploaded yet). */
  certificate: CertificateSettings | null;
  /** Umami config from cms/site_settings (null = tracking not set up). */
  analytics: AnalyticsSettings | null;
}

export interface Settings {
  contact: ContactSettings;
  site: SiteSettings;
}

export interface NavItem {
  id: number;
  title: string;
  href: string;
  children?: NavItem[];
}

export interface Navigation {
  home: NavItem;
  items: NavItem[];
}

export interface RedirectItem {
  from: string;
  to: string;
  status: 301 | 302;
}

// ---- Type guards (TS cannot narrow on the nested meta.type discriminant) ---

export const isHomePage = (p: PageData): p is HomePageData => p.meta.type === "home.HomePage";
export const isStandardPage = (p: PageData): p is StandardPageData =>
  p.meta.type === "home.StandardPage" || p.meta.type === "jobs.JobIndexPage";
export const isServiceIndexPage = (p: PageData): p is ServiceIndexPageData =>
  p.meta.type === "services.ServiceIndexPage";
export const isServicePage = (p: PageData): p is ServicePageData => p.meta.type === "services.ServicePage";
export const isJobPage = (p: PageData): p is JobPageData => p.meta.type === "jobs.JobPage";
