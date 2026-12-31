// Existing authored geography, shared by local services and civil authority.
const isolatedWorlds=new Set(['mortis','exegol','malachor','hoth','dagobah','ilum','tanalorr','peridea','ahch_to','polis_massa','crait','d_qar','ajan_kloss','atollon','narkina_5','bogano','dxun','yavin_4']);
export const isolatedCivicWorld=(id:string)=>isolatedWorlds.has(id);
