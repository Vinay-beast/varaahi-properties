import type { Property } from '../backend/db/data';
import { propertyLabels } from './propertyLabels';

type Listing = Pick<Property, 'title' | 'slug' | 'location' | 'district' | 'listing_type' | 'description'>;

// Only use a project highlight while the listing still contains the supporting detail.
const highlights = new Map<string, { name: string; location: string; district: string; evidence: string; description: string }>([
  ['gopala-brundavanam-sullurpeta', {
    name: 'Gopala Brundavanam — Sullurpeta', location: 'Sullurpeta', district: 'Tirupati',
    evidence: 'Sullurupeta–Chennai NH-16',
    description: 'Explore plots at Gopala Brundavanam in Sullurpeta, Tirupati district. See the layout near NH-16 on the Chennai route and request a site visit.',
  }],
  ['gundlapalem-layout', {
    name: 'Gundlapalem Layout', location: 'Gundlapalem, Nellore Rural', district: 'SPSR Nellore',
    evidence: 'Krishnapatnam Port Main Road',
    description: 'Explore Gundlapalem Layout in Nellore Rural, beside the Nellore–Krishnapatnam Port Main Road. Check survey numbers and ask about plot sizes.',
  }],
  ['anjani-balaji-icon-allipuram', {
    name: 'Anjani Balaji Icon — Allipuram', location: 'Allipuram, Nellore Rural', district: 'SPSR Nellore',
    evidence: '269, 284-A and 287-B',
    description: 'View the Anjani Balaji Icon layout in Allipuram, Nellore Rural. Check survey numbers 269, 284-A and 287-B and arrange a site visit.',
  }],
  ['sri-sai-lakshmi-brindavanam-pothireddypalem', {
    name: 'Sri Sai Lakshmi Brindavanam — Pothireddypalem', location: 'Pothireddypalem, Kovur Mandal', district: 'SPSR Nellore',
    evidence: 'near the existing Pothireddypalem Road',
    description: 'View the Sri Sai Lakshmi Brindavanam layout near Pothireddypalem Road in Kovur Mandal, Nellore. Ask about plot dimensions and site visits.',
  }],
  ['brundavanam-pothireddypalem-gnr', {
    name: 'Brundavanam — Pothireddypalem', location: 'Pothireddypalem, Kovur Mandal', district: 'SPSR Nellore',
    evidence: '248–251',
    description: 'Compare plot sizes at Brundavanam in Pothireddypalem, Kovur Mandal, Nellore. The layout plan covers survey numbers in the 248–251 series.',
  }],
  ['sri-lakshmi-varahi-avenue', {
    name: 'Sri Lakshmi Varahi Avenue', location: 'Gudipallipadu / Allipuram, Nellore Rural', district: 'SPSR Nellore',
    evidence: '409-A and 412 in Gudipallipadu',
    description: 'Explore Sri Lakshmi Varahi Avenue in Nellore Rural. Check survey details for Gudipallipadu and Allipuram and ask about plot sizes.',
  }],
  ['sree-balaji-ikon-kanuparthipadu', {
    name: 'Sree Balaji Ikon — Kanuparthipadu', location: 'Kanuparthipadu, Nellore Rural', district: 'SPSR Nellore',
    evidence: 'shows 30 ft roads',
    description: 'View the Sree Balaji Ikon layout in Kanuparthipadu, Nellore Rural. See the 30 ft roads shown on the plan and ask about individual plots.',
  }],
]);

export function propertySeo(p: Listing) {
  const { title: name } = propertyLabels(p.title);
  const locality = p.location.split(',')[0].trim();
  const district = p.district.replace(/^SPSR\s+/i, '');
  const hasLocality = name.toLowerCase().includes(locality.toLowerCase());
  const place = hasLocality ? district : locality || district;
  const title = place && !name.toLowerCase().includes(place.toLowerCase())
    ? `${name}${hasLocality && name.includes('—') ? ', ' : ' — '}${place}`
    : name;
  const highlight = highlights.get(p.slug);
  if (highlight && p.listing_type === 'Layout projects' && highlight.name === name &&
      highlight.location === p.location && highlight.district === p.district && p.description.includes(highlight.evidence)) {
    return { title, description: highlight.description };
  }
  return { title, description: `Explore ${title}. Ask about current pricing, availability and site visits.` };
}
