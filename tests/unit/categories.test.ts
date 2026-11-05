import {expect,it} from 'vitest';
import {propertyCategories} from '../../src/backend/services/categories';
it('separates the legacy literal newline categories and removes agriculture',()=>{
 expect(propertyCategories('Residential plots\\nAgricultural land\\nCommercial land\\nLayout projects')).toEqual(['Residential plots','Commercial land','Layout projects']);
});
it('preserves custom categories while trimming, deduplicating and filtering',()=>{
 expect(propertyCategories(' Residential plots\r\nAgricultural land\r\nHouses\nHouses\n')).toEqual(['Residential plots','Houses']);
});
