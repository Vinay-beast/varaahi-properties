import { expect, it } from 'vitest';
import { businessData, jsonLd, listingData } from '../../src/frontend/structuredData';

const site = 'https://varaahiproperties.com';
const p = {
  slug: 'example', title: 'Example (example plot size shown)', description: 'Plot plan',
  price: null, price_unit: 'total', updated_at: '2026-12-05 19:02:09', status: 'available',
};

it('connects public listings to the business and canonical breadcrumb trail', () => {
  const agency = businessData(site, { address: '27-01-202, Balaji Nagar, Nellore, Andhra Pradesh 524002' });
  expect(agency.address).toMatchObject({ streetAddress: '27-01-202, Balaji Nagar', addressLocality: 'Nellore', addressRegion: 'Andhra Pradesh', postalCode: '524002' });
  const [listing, trail] = listingData(site, p, []);
  expect(listing.publisher['@id']).toBe(agency['@id']);
  expect(listing.dateModified).toBe('2026-12-05T19:02:09Z');
  expect(trail.itemListElement.map(i => i.name)).toEqual(['Home', 'Properties', 'Example']);
  expect(trail.itemListElement[2].item).toBe(listing.url);
  expect(listing.offers).not.toHaveProperty('price');
});

it.each([['available', 'InStock'], ['on hold', 'OutOfStock'], ['sold', 'SoldOut']])('reflects %s status', (status, expected) => {
  const [listing] = listingData(site, { ...p, status, price: 1500, price_unit: 'sq ft' }, []);
  expect(listing.offers.availability).toBe('https://schema.org/' + expected);
  expect(listing.offers).not.toHaveProperty('price');
});

it('safely serializes listing text in script tags', () => {
  const value = { title: '</script>' };
  expect(jsonLd(value)).not.toContain('<');
  expect(JSON.parse(jsonLd(value))).toEqual(value);
});
