import {describe,it,expect} from 'vitest';
import {enquirySchema,propertySchema,fileKind,mapsUrl,safeUrl} from '../../src/backend/validation';
import {internationalPhone} from '../../src/backend/phone';
describe('public input validation',()=>{
 it('normalizes Indian local numbers and preserves international country codes',()=>{
  expect(internationalPhone('94900 68400')).toBe('919490068400');
  expect(internationalPhone('+1 (415) 555-0123')).toBe('14155550123');
  expect(internationalPhone('--------')).toBeUndefined();
 });
 it('requires consent and a real contact format',()=>{const enquiry={name:'Visitor',phone:'+919490068400',email:'',message:'Please arrange a site visit.',consent:'yes'};expect(enquirySchema.safeParse(enquiry).success).toBe(true);expect(enquirySchema.safeParse({...enquiry,consent:'no'}).success).toBe(false);expect(enquirySchema.safeParse({...enquiry,phone:'abc'}).success).toBe(false);});
 it('rejects script URLs, credentials and misleading map hosts',()=>{for(const value of ['javascript:alert(1)','https://user:pass@example.com'])expect(safeUrl.safeParse(value).success).toBe(false);for(const value of ['https://google.com.evil.example/map','https://evil.example'])expect(mapsUrl.safeParse(value).success).toBe(false);expect(mapsUrl.safeParse('https://maps.app.goo.gl/example').success).toBe(true);});
 it('checks file content instead of trusting filenames',()=>{expect(fileKind(new TextEncoder().encode('<script>bad</script>'))).toBe(null);expect(fileKind(new TextEncoder().encode('%PDF-1.4\nexample\n%%EOF'))).toBe('application/pdf');expect(fileKind(new TextEncoder().encode('%PDF-1.4\ntruncated'))).toBe(null);});
 it('rejects incomplete properties and unsafe slugs',()=>{expect(propertySchema.safeParse({slug:'../../admin',title:'Bad'}).success).toBe(false);});
});
