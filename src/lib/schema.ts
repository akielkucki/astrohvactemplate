// Schema.org JSON-LD for each page. The layout calls this with the keys a page asks for.
import type { Crumb, FaqItem } from './site';

type Data = Record<string, any>;
export type SchemaKey = 'business' | 'services' | 'service' | 'article' | 'faq' | 'breadcrumb';

type PageInfo = {
  isHome: boolean;
  canonical: string;
  item?: Data | null;
  faq?: FaqItem[];
  crumbs?: (Crumb & { abs: string })[];
};

export function schemaFor(keys: SchemaKey[], site: Data, page: PageInfo): string {
  if (!keys?.length) return '';
  const { business, contact, hours, area, reviews } = site;
  const url = site.site.url;
  const id = `${url}/#business`;
  const item = page.item;
  const graph: Data[] = [];
  const places = () => area.allTowns.map((t: string) => ({ '@type': 'Place', name: `${t}, ${contact.state}` }));

  if (keys.includes('business')) {
    const node: Data = {
      '@type': 'HVACBusiness',
      '@id': id,
      name: business.name,
      url: `${url}/`,
      telephone: contact.phone,
      ...(contact.email && { email: contact.email }),
      address: {
        '@type': 'PostalAddress',
        ...(contact.street && { streetAddress: contact.street }),
        addressLocality: contact.city,
        addressRegion: contact.state,
        postalCode: contact.zip,
        addressCountry: 'US',
      },
      openingHours: hours.schema,
      areaServed: places(),
      ...(business.yearFounded && { foundingDate: String(business.yearFounded) }),
      ...(site.site.ogImageUrl && { image: site.site.ogImageUrl }),
    };
    // Only a real (non-sample) Google rating with a listing URL.
    if (site.hasRating) {
      node.aggregateRating = { '@type': 'AggregateRating', ratingValue: String(reviews.google.rating), reviewCount: String(reviews.google.count) };
    }
    graph.push(node);
  }
  if (keys.includes('services')) {
    const list = page.isHome ? site.services.filter((s: Data) => s.home !== false) : site.services;
    for (const s of list) {
      graph.push({
        '@type': 'Service',
        name: page.isHome ? s.homeName : s.name,
        serviceType: s.name,
        description: s.short,
        provider: { '@id': id },
        areaServed: area.region,
        url: `${url}/${s.url}`,
      });
    }
  }
  if (keys.includes('service') && item) {
    graph.push({
      '@type': 'Service',
      name: item.name,
      serviceType: item.name,
      description: item.body,
      provider: { '@id': id },
      areaServed: places(),
      url: page.canonical,
    });
  }
  if (keys.includes('article') && item) {
    graph.push({
      '@type': 'Article',
      headline: item.title,
      description: item.summary,
      ...(item.updatedIso && { dateModified: item.updatedIso }),
      author: { '@id': id },
      publisher: { '@id': id },
      mainEntityOfPage: page.canonical,
    });
  }
  if (keys.includes('faq') && page.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
  }
  if (keys.includes('breadcrumb') && page.crumbs?.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: page.crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: c.abs })),
    });
  }
  // Escape "<" so nothing inside the JSON can close the <script> tag.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c');
}
