import { expect, it } from 'vitest';
import { galleryImages, imageAlt } from '../../src/frontend/propertyImages';

const original = { is_cover: 0, file_type: 'image', alt_text: 'Layout — supplied brochure; not a site photograph' };
const cover = { ...original, is_cover: 1, alt_text: 'Full-image cover preview: ' + original.alt_text };

it('keeps the original and its disclosure when a matching preview exists', () => {
  const images = galleryImages([cover, original], 'Layout');
  expect(images).toEqual([{ ...original, alt_text: 'Layout — brochure; not a site photograph' }]);
  expect(imageAlt(cover.alt_text, 'Layout')).toBe(images[0].alt_text);
});

it('retains standalone covers, distinguishes plans and excludes PDFs', () => {
  const plan = { ...original, file_type: 'layout', alt_text: ' ' };
  expect(galleryImages([cover, plan, { ...plan, file_type: 'pdf' }], 'Layout').map(i => i.alt_text))
    .toEqual(['Layout — brochure; not a site photograph', 'Layout — layout plan 2']);
  expect(imageAlt(' ', 'Nellore')).toBe('Nellore');
});
