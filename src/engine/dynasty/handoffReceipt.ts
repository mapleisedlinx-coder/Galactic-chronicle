import type { CharacterState, HandoffReceipt, VaultScenarioReceipt } from '../types';
import {readEstateBalanceDisclosure} from './estateBalance';
import {knownPropertyPlanet} from '../propertyIntegrity';
import {normalizeHomeworldSlug} from '../catalogIndex';

const directives = new Set(['equal_children', 'primary_heir', 'spouse_and_heirs', 'institution_endowment', 'galactic_charity']);
const cashDirectives = new Set(['equal_children', 'primary_heir', 'spouse_and_heirs', 'galactic_charity']);
const record = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const id = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 300;
const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 10000 && v.every(id) && new Set(v).size === v.length;
const amount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const optionalId = (v: unknown) => v === undefined || id(v);
const canonicalName=(planetId:string,value:unknown):string|undefined=>{
 if(!id(value))return;
 const slug=normalizeHomeworldSlug(value);
 return slug===planetId||(!knownPropertyPlanet(slug)&&slug.replace(/_/g,'')===planetId.replace(/_/g,''))?value:undefined;
};
const optionalIds = (v: unknown) => v === undefined || ids(v);
const firm = (v: unknown) => record(v) && optionalId(v.name) && optionalId(v.beneficiary) &&
  typeof v.receives === 'boolean' && typeof v.transfers === 'boolean' && (!v.receives || v.transfers) && amount(v.stake);

/** Trust only a receipt with the current successor identity and valid data.
 * This is historical evidence, never an entitlement or instruction to transfer. */
export function readHandoffReceipt(value: unknown, heirId: string, currentYear: number): HandoffReceipt | undefined {
  if (!record(value) || value.version !== 1 || !id(value.parentId) || value.parentId === heirId ||
      value.heirId !== heirId || value.id !== `handoff:${value.parentId}:${heirId}` ||
      !id(value.childRelationshipId) || typeof value.year !== 'number' || !Number.isFinite(value.year) || value.year > currentYear ||
      (value.mode !== 'early' && value.mode !== 'posthumous') || !directives.has(String(value.willDirectiveId)) ||
      !ids(value.eligibleChildIds) || !value.eligibleChildIds.includes(value.childRelationshipId) ||
      !firm(value.company) || !firm(value.consortium) || !amount(value.grossCredits) || !amount(value.transferredCredits) ||
      !ids(value.transferredStarshipIds) || !ids(value.transferredAssetIds) ||
      !ids(value.transferredPropertyIds) || !ids(value.transferredVenueIds)) return undefined;
  const p = value.inheritance;
  if (!record(p) || !amount(p.debt) || !amount(p.gift) || !amount(p.creditsShare) ||
      typeof p.custodian !== 'boolean' || !optionalId(p.beneficiaryId) || !cashDirectives.has(String(p.directive)) ||
      !ids(p.starshipIds) || !ids(p.assetIds) || !optionalIds(p.realEstatePropertyIds) || !optionalIds(p.venueIds) ||
      p.isPosthumous !== (value.mode === 'posthumous') || !amount(p.childrenCount) ||
      (p.trustBonus !== undefined && !amount(p.trustBonus))) return undefined;
  // Old receipts keep their original documented facts. A malformed optional
  // disclosure is not a reason to erase an otherwise valid historical handoff.
  const parentBalance=readEstateBalanceDisclosure(value.parentBalance,Number(value.grossCredits));
  const b=value.birthplace;
  const birthplace:HandoffReceipt['birthplace']=b===undefined?undefined:record(b)&&b.status==='recorded'&&b.childRelationshipId===value.childRelationshipId&&id(b.planetId)&&knownPropertyPlanet(b.planetId)?{status:'recorded',childRelationshipId:value.childRelationshipId,planetId:b.planetId,...(canonicalName(b.planetId,b.planetName)?{planetName:canonicalName(b.planetId,b.planetName)}:{})}:{status:'unknown',childRelationshipId:value.childRelationshipId};
  const {parentBalance:_unverified,birthplace:_unverifiedBirth,...base}=value;
  return {...base,...(parentBalance?{parentBalance}:{}),...(birthplace?{birthplace}:{})} as unknown as HandoffReceipt;
}

/** Shared restore/display policy: an actual handed-off life must not infer
 * birthplace from its current station. Older handoffs without this optional
 * evidence retain independent known birth fields, not a location fallback. */
export function ordinaryHeirBirthplace(s:Partial<Pick<CharacterState,'id'|'currentYear'|'parentEntryId'|'handoffReceipt'|'birthPlanetId'|'homeworld'>>):{successor:boolean;planetId?:string;homeworld?:string;openingYear?:number}{
 const handoff=typeof s.id==='string'&&typeof s.currentYear==='number'?readHandoffReceipt(s.handoffReceipt,s.id,s.currentYear):undefined;
 // A foreign receipt attached to an unrelated founder is not evidence that
 // the founder is a successor. An actual legacy heir has parentEntryId.
 const successor=!!handoff||!!s.parentEntryId;
 if(!successor)return {successor:false};
 if(s.handoffReceipt&&!handoff)return {successor:true};
 const proof=handoff?.birthplace;
 if(proof)return {successor:true,openingYear:handoff!.year,...(proof.status==='recorded'&&proof.planetId===s.birthPlanetId?{planetId:proof.planetId,homeworld:proof.planetName??canonicalName(proof.planetId,s.homeworld)??proof.planetId}:{})};
 const nameId=typeof s.homeworld==='string'?normalizeHomeworldSlug(s.homeworld):undefined;
 const knownNameId=nameId&&knownPropertyPlanet(nameId)?nameId:undefined;
 const id=typeof s.birthPlanetId==='string'?s.birthPlanetId:knownNameId;
 // Old independently known, contradictory birth-world fields are not proof.
 const known=id&&knownPropertyPlanet(id)&&(!knownNameId||knownNameId===id);
 return {successor:true,openingYear:handoff?.year,...(known?{planetId:id,homeworld:canonicalName(id,s.homeworld)??id}:{})};
}

export function readVaultScenario(value:unknown, heirId:string, currentYear:number): VaultScenarioReceipt|undefined {
 if(!record(value)||value.version!==1||value.mode!=='vault_scenario'||!id(value.parentId)||value.parentId===heirId||
  value.heirId!==heirId||!id(value.sourceEraId)||!id(value.targetEraId)||typeof value.sourceYear!=='number'||!Number.isSafeInteger(value.sourceYear)||
  typeof value.targetYear!=='number'||!Number.isSafeInteger(value.targetYear)||value.targetYear>currentYear)return undefined;
 const b=value.birthplace;
 const birthplace=record(b)&&id(b.childId)&&b.childId!==heirId&&b.childId!==value.parentId&&id(b.planetId)?{childId:b.childId,planetId:b.planetId}:undefined;
 const {birthplace:_unverified,...base}=value;
 return {...base,...(birthplace?{birthplace}:{})} as unknown as VaultScenarioReceipt;
}
