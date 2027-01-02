import { expect, it } from 'vitest';
import { propertyLabels } from '../../src/frontend/propertyLabels';

it('moves the sample size disclosure next to the measurement', () => {
  expect(propertyLabels('Layout (Phase 2) (example plot size shown)')).toEqual({
    title: 'Layout (Phase 2)', areaLabel: 'Example plot size',
  });
});

it('preserves regular titles and area labels', () => {
  expect(propertyLabels('Layout (Phase 2)')).toEqual({
    title: 'Layout (Phase 2)', areaLabel: 'Land area',
  });
});
