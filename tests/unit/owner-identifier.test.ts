import {expect,it} from 'vitest';
import {ownerIdentifierSchema} from '../../src/backend/validation';
it('accepts an email login while retaining existing usernames',()=>{
 expect(ownerIdentifierSchema.safeParse('owner@example.com').success).toBe(true);
 expect(ownerIdentifierSchema.safeParse('qa-owner').success).toBe(true);
 for(const invalid of ['owner@','ab','owner name','a'.repeat(255)+'@example.com'])expect(ownerIdentifierSchema.safeParse(invalid).success).toBe(false);
});
