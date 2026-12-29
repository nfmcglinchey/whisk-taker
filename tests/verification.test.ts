// @vitest-environment jsdom
import {test,expect} from 'vitest';
import {readAttempt,writeAttempt,clearAttempt,remainingSeconds} from '../src/verification';
test('verification request status is scoped to the account and persistent',()=>{
 const a={uid:'a',at:1000,status:'accepted' as const};writeAttempt(a);
 expect(readAttempt('a')).toEqual(a);expect(readAttempt('b')).toBeNull();
 expect(remainingSeconds(readAttempt('a'),2000)).toBe(59);
 expect(remainingSeconds(readAttempt('a'),61000)).toBe(0);
 clearAttempt('a');expect(readAttempt('a')).toBeNull();
});
test('rate limit and quota errors wait longer, ordinary failures permit retry',()=>{
 expect(remainingSeconds({uid:'a',at:1000,status:'failed',code:'auth/too-many-requests'},2000)).toBe(899);
 expect(remainingSeconds({uid:'a',at:1000,status:'failed',code:'auth/quota-exceeded'},2000)).toBe(899);
 expect(remainingSeconds({uid:'a',at:1000,status:'failed',code:'auth/operation-not-allowed'},2000)).toBe(0);
});
