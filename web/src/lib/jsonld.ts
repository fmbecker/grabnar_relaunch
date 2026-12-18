import type { ContactSettings, JobPageData, Settings } from "./types";

/**
 * Pages that unambiguously identify this company, for schema.org/sameAs. Taken from the CMS,
 * never written in here: the social links the editors maintain (empty as long as the company has
 * no profiles) plus the entry in the certifier's register, which the footer links anyway and
 * which names this GmbH with its certificate number.
 *
 * Anything else would have to be invented, and an invented profile is worse than a missing one.
 */
function sameAs(settings: Settings): string[] {
  const urls = [
    ...settings.site.social_links.map((link) => link.url),
    settings.site.certificate?.url ?? "",
  ].filter((url) => /^https?:\/\//.test(url));
  return [...new Set(urls)];
}

export function localBusiness(settings: Settings, site: string) {
  const c = settings.contact;
  const profiles = sameAs(settings);
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    // A name of its own for the company, so other markup can point at it instead of repeating it.
    "@id": new URL("#org", site).href,
    name: c.company_name,
    url: site,
    ...(profiles.length ? { sameAs: profiles } : {}),
    telephone: c.phone,
    email: c.email,
    address: { "@type": "PostalAddress", streetAddress: c.street, postalCode: c.postal_code, addressLocality: c.city, addressCountry: "DE" },
    ...(c.latitude && c.longitude ? { geo: { "@type": "GeoCoordinates", latitude: c.latitude, longitude: c.longitude } } : {}),
    areaServed: c.service_area || undefined,
  };
}

const EMPLOYMENT: Record<string, string> = {
  FULL_TIME: "FULL_TIME", PART_TIME: "PART_TIME", MINI_JOB: "PART_TIME", TEMPORARY: "TEMPORARY", APPRENTICE: "INTERN",
};

export function jobPosting(job: JobPageData, c: ContactSettings, site: string, path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: `<p>${job.teaser}</p>${job.tasks}${job.requirements}${job.benefits}`,
    datePosted: job.first_published_at?.slice(0, 10),
    validThrough: job.valid_through ?? undefined,
    employmentType: EMPLOYMENT[job.employment_type] ?? "FULL_TIME",
    url: new URL(path, site).toString(),
    hiringOrganization: { "@type": "Organization", name: c.company_name, sameAs: site },
    jobLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: job.location, addressRegion: "Baden-Württemberg", addressCountry: "DE" },
    },
  };
}
