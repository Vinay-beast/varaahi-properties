import { expect, it } from 'vitest';
import { activeAreas, locationLinks, inArea, areas } from '../../src/backend/services/locations';

const district = 'SPSR Nellore';
const rows = [
  { slug: 'a', location: 'Allipuram, Nellore Rural', district },
  { slug: 'b', location: 'Gudipallipadu / Allipuram, Nellore Rural', district },
  { slug: 'c', location: 'Sullurpeta', district: 'Tirupati' },
  { slug: 'd', location: 'Pothireddypalem, Kovur Mandal', district },
  { slug: 'e', location: 'Pothireddypalem, Kovur Mandal', district },
];

it('groups only matching district and locality names, including shared layouts', () => {
  expect(areas.map(area => rows.filter(r => inArea(r, area)).length)).toEqual([4, 2, 2]);
  expect(activeAreas(rows.slice(1, 3))).toEqual([]);
  expect(inArea({ ...rows[0], location: 'New Allipuram' }, areas[1])).toBe(false);
  expect(inArea({ ...rows[0], district: 'Tirupati' }, areas[1])).toBe(false);
});

it('links each locality to its comparison page or sole project', () => {
  expect(locationLinks(rows).map(link => link.href)).toEqual([
    '/properties/location/allipuram', '/properties/b', '/properties/c', '/properties/location/pothireddypalem',
  ]);
  expect(locationLinks(rows.slice(0, 1))[0].href).toBe('/properties/a');
});
