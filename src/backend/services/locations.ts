type LocationRow = { location: string; district: string; slug: string };

export const areas = [
  {
    slug: 'nellore', name: 'Nellore district', locality: '',
    description: 'Compare plots in Nellore district by locality, layout and land area. Open a project to review its plan and request a site visit.',
    tip: 'Start with the locality, then check the approach road on each plan. For a site visit, ask for the exact entrance to the layout.',
  },
  {
    slug: 'allipuram', name: 'Allipuram, Nellore', locality: 'Allipuram',
    description: 'Compare plots in Allipuram, Nellore Rural, including layouts that extend into Gudipallipadu. Review survey details and request a visit.',
    tip: 'Some layouts span both Allipuram and Gudipallipadu. Ask which village and survey number correspond to the specific plot you want to visit.',
  },
  {
    slug: 'pothireddypalem', name: 'Pothireddypalem, Nellore', locality: 'Pothireddypalem',
    description: 'Compare plots in Pothireddypalem, Kovur Mandal. Review layout plans, plot dimensions and road access before scheduling a visit.',
    tip: 'The layouts here have similar names. When asking about a plot, share the full project name and plot number so the team can match it to the right plan.',
  },
];

export function inArea(row: LocationRow, area: typeof areas[number]) {
  const district = row.district.trim().replace(/^SPSR\s+/i, '');
  const localities = row.location.split(',')[0].split('/').map(part => part.trim().toLowerCase());
  return district.toLowerCase() === 'nellore' && (!area.locality || localities.includes(area.locality.toLowerCase()));
}

export function areaPath(slug: string) {
  return '/properties/location/' + slug;
}

export function activeAreas(rows: LocationRow[]) {
  return areas.filter(area => rows.filter(row => inArea(row, area)).length >= 2);
}

export function locationLinks(rows: LocationRow[]) {
  const groups = activeAreas(rows);
  return [...new Set(rows.map(row => row.location))].map(location => {
    const matches = rows.filter(row => row.location === location);
    const group = groups.find(area => area.locality && matches.every(row => inArea(row, area))
      && location.split(',')[0].trim().toLowerCase() === area.locality.toLowerCase());
    const href = group ? areaPath(group.slug) : matches.length === 1
      ? '/properties/' + matches[0].slug : '/properties?q=' + encodeURIComponent(location);
    return { location, href };
  });
}
