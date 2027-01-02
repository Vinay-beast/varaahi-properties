// Imported listings flag illustrative measurements in the stored title.
export function propertyLabels(storedTitle: string) {
  const title = storedTitle.replace(/\s*\(example plot size shown\)\s*$/i, '') || storedTitle;
  return { title, areaLabel: title === storedTitle ? 'Land area' : 'Example plot size' };
}
