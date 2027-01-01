import type { CharacterState, EstateBalanceDisclosure } from '../types';

/** Historical disclosure only: the negative part is already contained in the
 * actual household balance and is never a new loan or an heir liability. */
export function estateBalanceDisclosure(parent:Pick<CharacterState,'credits'>):EstateBalanceDisclosure{
 return {signedCredits:parent.credits,overdraftLiability:Math.max(0,-parent.credits)};
}
export function readEstateBalanceDisclosure(raw:unknown,grossCredits:number):EstateBalanceDisclosure|undefined{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return;
 const r=raw as EstateBalanceDisclosure;
 if(typeof r.signedCredits!=='number'||!Number.isFinite(r.signedCredits)||Math.abs(r.signedCredits)>Number.MAX_SAFE_INTEGER/100||
   !Number.isFinite(r.overdraftLiability)||r.overdraftLiability!==Math.max(0,-r.signedCredits)||grossCredits!==Math.max(0,r.signedCredits))return;
 return {signedCredits:r.signedCredits,overdraftLiability:r.overdraftLiability};
}
