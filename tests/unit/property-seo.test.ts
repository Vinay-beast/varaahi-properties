import { expect, it } from 'vitest';
import { propertySeo } from '../../src/frontend/propertySeo';

const listing = {
  slug: 'gundlapalem-layout', title: 'Gundlapalem Layout (example plot size shown)',
  location: 'Gundlapalem, Nellore Rural', district: 'SPSR Nellore',
  listing_type: 'Layout projects', description: 'Beside the Nellore to Krishnapatnam Port Main Road.',
};

it('uses the clean project name, district and supported project details', () => {
  const seo = propertySeo(listing);
  expect(seo.title).toBe('Gundlapalem Layout — Nellore');
  expect(seo.description).toContain('Krishnapatnam Port Main Road');
});

it('drops old highlights after a listing changes or loses the supporting detail', () => {
  for (const change of [{ description: '' }, { location: 'Kovur' }, { title: 'Another layout' }]) {
    expect(propertySeo({ ...listing, ...change }).description).not.toContain('Krishnapatnam');
  }
});

it('uses the current listing for new properties without repeating the locality', () => {
  const seo = propertySeo({ ...listing, slug: 'new', title: 'Green Park', location: 'Kovur' });
  expect(seo.title).toBe('Green Park — Kovur');
  expect(seo.description).toContain(seo.title);
});
