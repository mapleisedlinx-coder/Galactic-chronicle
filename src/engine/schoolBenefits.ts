import type { CharacterState as Life } from './types';
export function scholarshipDiscount(s:Life,cost:number):number {
  return s.age>=16&&s.sandboxRules?.challenge==null&&s.lifePath?.graduation==='scholarship'&&!s.lifePath?.benefitUsed?Math.min(300,Math.max(0,cost)):0;
}
