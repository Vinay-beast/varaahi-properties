import type { Property } from '../backend/db/data';
import { propertyLabels } from './propertyLabels';

export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function agentRef(site: string) {
  return { '@id': new URL('/#agency', site).href };
}

export function businessData(site: string, s: Record<string, string>) {
  const parts = s.address?.match(/^(.+),\s*([^,]+),\s*([^,]+?)\s+(\d{6})$/);
  return {
    '@context': 'https://schema.org', '@type': 'RealEstateAgent', ...agentRef(site),
    name: s.business_name, url: new URL('/', site).href, telephone: s.phone, email: s.email,
    address: {
      '@type': 'PostalAddress', streetAddress: parts?.[1] ?? s.address,
      addressLocality: parts?.[2], addressRegion: parts?.[3], postalCode: parts?.[4], addressCountry: 'IN',
    },
  };
}

export function breadcrumbs(site: string, section: 'properties' | 'blog', name: string, url: string) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { name: 'Home', item: new URL('/', site).href },
      { name: section === 'properties' ? 'Properties' : 'Insights', item: new URL('/' + section, site).href },
      { name, item: url },
    ].map((entry, i) => ({ '@type': 'ListItem', position: i + 1, ...entry })),
  };
}

type Listing = Pick<Property, 'title' | 'slug' | 'description' | 'updated_at' | 'status' | 'price' | 'price_unit'>;

export function listingData(site: string, p: Listing, images: string[]) {
  const name = propertyLabels(p.title).title;
  const url = new URL('/properties/' + p.slug, site).href;
  const availability = p.status === 'available' ? 'InStock' : p.status === 'sold' ? 'SoldOut' : 'OutOfStock';
  return [{
    '@context': 'https://schema.org', '@type': 'RealEstateListing', '@id': url + '#listing',
    name, url, description: p.description, publisher: agentRef(site),
    dateModified: p.updated_at.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/, '$1T$2Z'),
    image: images.length ? images : undefined,
    offers: {
      '@type': 'Offer', url, availability: 'https://schema.org/' + availability,
      ...(p.price !== null && p.price_unit === 'total' ? { price: p.price, priceCurrency: 'INR' } : {}),
    },
  }, breadcrumbs(site, 'properties', name, url)] as const;
}
