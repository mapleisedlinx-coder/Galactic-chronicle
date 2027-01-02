import {mentorDynastyChildLock} from './mentorship';
import {estateBalanceDisclosure} from './estateBalance';
import {sovereignRestitutionDue} from '../sovereignScenario/treasuryModel';

/** Outstanding verified liabilities are reserved once before liquid estate allocation. */
export function estateLiabilities(parent:CharacterState){
 const loanPrincipal=(parent.debtState?.activeLoans??[]).reduce((sum,loan)=>sum+Math.max(0,loan.principalRemaining),0);
 const publicRestitution=sovereignRestitutionDue(parent);
 const total=loanPrincipal+publicRestitution;
 return {loanPrincipal,publicRestitution,total,netCash:Math.max(0,parent.credits-total)};
}
import {usablePropertyRecords} from '../propertyIntegrity';
import { treasuryNet, treasuryOf } from '../businessTreasury';
import { getConsortiumValuation } from '../simulation/tycoon/valuation';
import { VENUE_EMPIRE_CATALOG } from '../venuePortfolio';
import { prependChronicle } from '../chronicle/entries';
import { getCurrentPlanet, getEraById, getPlanetById } from '../catalogIndex';
import { ensureDeepLifeState, isLivingSpouseRelationship } from '../deepLifeEngine';
import { ADULT_AGE, clamp, getPlayableChildren, makeLogId } from '../enginePrimitives';
import { ensureEverydayExpandedState } from '../everydayExpanded';
import type {
  CharacterState,
  ChildInheritancePreview,
  ChronicleEntry,
  EstateWillPlanId,
  GameCatalog,
  ReconciledWillState,
  RelationshipRecord,
  SuccessionHeirPreviewEntry,
  SuccessionReadinessPreview,
  UnifiedWillDirectiveId,
  WillDirectiveId,
} from '../types';

/** Resolve the same species fallback order used by the actual child handoff. */
export function successionChildSpecies(parent:CharacterState,child:RelationshipRecord,catalog:GameCatalog){
  const era=getEraById(catalog,parent.eraId)??catalog.eras[0];
  const allSpecies=[...era.speciesPool,...catalog.eras.flatMap(e=>e.speciesPool)];
  return allSpecies.find(s=>child.speciesId&&s.id===child.speciesId)
    ??allSpecies.find(s=>s.name.toLowerCase()===(child.species??'').toLowerCase())
    ??allSpecies.find(s=>s.id===parent.speciesId)??era.speciesPool[0];
}
export function successionChildLock(parent:CharacterState,childId:string,catalog:GameCatalog):string|undefined {
  const child=getPlayableChildren(parent).find(c=>c.id===childId);
  if(!child)return 'Selected child was not found in this character’s family.';
  const species=successionChildSpecies(parent,child,catalog);
  if(Math.max(0,child.age??0)>=species.lifespanMax)return 'This child has already reached the end of their species’ lifespan.';
}
/**
 * Reconciles the legacy dual-will fields (`deepLife.willDirective` & `everydayExpanded.estateWillPlan`)
 * into a single authoritative succession model with zero double-stacking perks.
 */
export function reconcileWillDirectives(parent: CharacterState): ReconciledWillState {
  const plan: EstateWillPlanId = parent.everydayExpanded?.estateWillPlan ?? 'balanced_family';
  const rawDirective = parent.deepLife?.willDirective;
  const willFiled = Boolean(parent.deepLife?.willFiled);

  // Legacy saves initialized primary_heir before any explicit will was filed.
  const effectiveDirective: WillDirectiveId =
    plan === 'charitable_relief' && !willFiled
      ? 'galactic_charity'
      : plan === 'eldest_heir_vault' && !willFiled
        ? 'primary_heir'
        : rawDirective === 'primary_heir' && !willFiled && !parent.designatedHeirId
          ? 'equal_children'
          : rawDirective ?? 'equal_children';

  // Charity triggers from either field without ever stacking the +5 INT / +5 CHA / +6 Light perk twice.
  const grantsCharityBonus =
    effectiveDirective === 'galactic_charity' || plan === 'charitable_relief';

  const grantsInstitutionEndowment =
    plan === 'institution_endowment' && Boolean(parent.legacyInstitution);

  const grantsEldestVaultBonus =
    plan === 'eldest_heir_vault' && effectiveDirective !== 'galactic_charity';

  let unifiedId: UnifiedWillDirectiveId = 'equal_children';
  if (effectiveDirective === 'galactic_charity' || (plan === 'charitable_relief' && !willFiled)) {
    unifiedId = 'galactic_charity';
  } else if (plan === 'institution_endowment') {
    unifiedId = 'institution_endowment';
  } else if (effectiveDirective === 'spouse_and_heirs') {
    unifiedId = 'spouse_and_heirs';
  } else if (effectiveDirective === 'primary_heir') {
    unifiedId = 'primary_heir';
  }

  const labelMap: Record<UnifiedWillDirectiveId, { label: string; summary: string }> = {
    equal_children: {
      label: 'Equal Family Split',
      summary: 'Divides net credits, starships, properties, and venues evenly among living children (stronghold to primary heir).',
    },
    primary_heir: {
      label: 'Primary Heir Vault',
      summary: 'Transfers 100% of net credits, ships, properties, stronghold, and portfolio to your designated heir.',
    },
    spouse_and_heirs: {
      label: '50% Spouse / 50% Heirs',
      summary: 'Reserves half of net credits for your living spouse before dividing remaining cash, ships, and properties evenly across children.',
    },
    institution_endowment: {
      label: 'Institution Endowment',
      summary: 'Endows up to 10,000 cr into your founded institution treasury before family inheritance.',
    },
    galactic_charity: {
      label: 'Galactic Relief Endowment',
      summary: 'Donates estate to Outer Rim relief (+5 INT, +5 CHA, +6 Light once to your heir).',
    },
  };

  return {
    unifiedId,
    directive: effectiveDirective,
    estateWillPlan: plan,
    label: labelMap[unifiedId].label,
    summary: labelMap[unifiedId].summary,
    willFiled,
    grantsCharityBonus,
    grantsInstitutionEndowment,
    grantsEldestVaultBonus,
  };
}

export function setUnifiedEstateWill(
  state: CharacterState,
  unifiedId: UnifiedWillDirectiveId
): { state: CharacterState; success: boolean; message: string } {
  if (!state.alive) {
    return { state, success: false, message: 'Character is deceased.' };
  }
  if (state.age < 18) {
    return { state, success: false, message: 'Filing a notarized Will & Testament requires Age 18+.' };
  }

  const dl = ensureDeepLifeState(state);
  const exp = ensureEverydayExpandedState(state);

  let nextDirective: WillDirectiveId = 'equal_children';
  let nextPlan: EstateWillPlanId = 'balanced_family';

  if (unifiedId === 'primary_heir') {
    nextDirective = 'primary_heir';
    nextPlan = 'eldest_heir_vault';
  } else if (unifiedId === 'spouse_and_heirs') {
    nextDirective = 'spouse_and_heirs';
    nextPlan = 'balanced_family';
  } else if (unifiedId === 'institution_endowment') {
    nextDirective = state.designatedHeirId ? 'primary_heir' : 'equal_children';
    nextPlan = 'institution_endowment';
  } else if (unifiedId === 'galactic_charity') {
    nextDirective = 'galactic_charity';
    nextPlan = 'charitable_relief';
  }

  const nextState: CharacterState = {
    ...state,
    deepLife: {
      ...dl,
      willDirective: nextDirective,
      willFiled: true,
    },
    everydayExpanded: {
      ...exp,
      estateWillPlan: nextPlan,
    },
  };

  const reconciled = reconcileWillDirectives(nextState);
  const entry: ChronicleEntry = {
    id: makeLogId('will', state.currentYear, state.age, state.chronicle.length + 1),
    year: state.currentYear,
    age: state.age,
    type: 'life',
    title: `Estate Will Filed — ${reconciled.label}`,
    body: `Holo-notarized succession directive: ${reconciled.summary}`,
  };

  return {
    success: true,
    message: `Estate will updated: ${reconciled.label}.`,
    state: {
      ...nextState,
      chronicle: prependChronicle(entry, state.chronicle),
    },
  };
}

export function designateDynastyHeir(
  state: CharacterState,
  childId: string
): { state: CharacterState; success: boolean; message: string } {
  if(!state.alive||state.prison||state.age<18)return {state,success:false,message:'An adult, living parent must designate the heir.'};
  const children = getPlayableChildren(state);
  const target = children.find((c) => c.id === childId);
  if (!target) {
    return { state, success: false, message: 'Selected living child was not found in your family.' };
  }
  return {
    success: true,
    message: `${target.name} designated as primary dynasty heir.`,
    state: {
      ...state,
      designatedHeirId: target.id,
    },
  };
}

export function getOrderedDistributionChildIds(
  children: RelationshipRecord[],
  beneficiaryId?: string
): string[] {
  const ordered = [
    ...(beneficiaryId ? [beneficiaryId] : []),
    ...children.map((c) => c.id).filter((id) => id !== beneficiaryId),
  ];
  return Array.from(new Set(ordered));
}

export function distributeEstateItems<T>(
  items: T[],
  orderedChildIds: string[],
  targetChildId: string | undefined,
  splitEqually: boolean,
  isPrimaryCustodian: boolean
): T[] {
  if (items.length === 0) return [];
  if (splitEqually) {
    if (orderedChildIds.length === 0 || !targetChildId) return [];
    const idx = orderedChildIds.indexOf(targetChildId);
    if (idx === -1) return [];
    const divisor = orderedChildIds.length;
    return items.filter((_, i) => i % divisor === idx);
  }
  return isPrimaryCustodian ? [...items] : [];
}

/** A going concern follows one legal successor: premises cannot be split away
 * from the company. Voluntary transfers require an explicit heir designation. */
export function companySuccession(parent:CharacterState,target:string|undefined,isPosthumous:boolean){
  const company=parent.businessEmpire;
  const children=getPlayableChildren(parent);
  const designated=children.find(r=>r.id===parent.designatedHeirId);
  const beneficiary=designated??(parent.designatedHeirId?[...children].sort((a,b)=>(b.age??0)-(a.age??0))[0]:children[0]);
  const charitable=reconcileWillDirectives(parent).directive==='galactic_charity';
  const transfers=Boolean(company&&beneficiary&&!charitable&&(isPosthumous||designated));
  // Value the founder's stake using the latest closed trading year's valuation,
  // not peak value or speculative future income. Physical premises have a
  // conservative secondhand-value floor when a firm never completed a full year.
  const trailing=company?.history?.filter(h=>h.year<=parent.currentYear).sort((a,b)=>b.year-a.year)[0]?.valuation??0;
  const liquidation=(parent.ownedVenues??[]).filter(v=>v.companyOwned).reduce((n,v)=>n+Math.round((VENUE_EMPIRE_CATALOG.find(d=>d.id===v.typeId)?.purchaseCost??0)*.5),0);
  const market=Math.max(trailing,liquidation)+(company?treasuryNet(company):0);
  const stake=company&&!treasuryOf(company).quarantined?Math.round(Math.max(0,market)*Math.max(0,Math.min(100,company.founderEquityPct??100))/100):0;
  return {name:company?.companyName,beneficiary:beneficiary?.id,beneficiaryName:beneficiary?.name,transfers,receives:Boolean(transfers&&beneficiary?.id===target),stake};
}

/** Income-bearing consortium property follows the same single authorized
 * successor as the family company, independently of a real inherited home. */
export function consortiumSuccession(parent:CharacterState,target:string|undefined,isPosthumous:boolean){
  const firm=parent.tycoonEmpire;
  const children=getPlayableChildren(parent);
  const designated=children.find(r=>r.id===parent.designatedHeirId);
  const beneficiary=designated??(parent.designatedHeirId?[...children].sort((a,b)=>(b.age??0)-(a.age??0))[0]:children[0]);
  const charitable=reconcileWillDirectives(parent).directive==='galactic_charity';
  const transfers=Boolean(firm&&beneficiary&&!charitable&&(isPosthumous||designated));
  const stake=firm?getConsortiumValuation(parent).subsidiariesValue:0;
  return {name:firm?.consortiumName,beneficiary:beneficiary?.id,beneficiaryName:beneficiary?.name,
    transfers,receives:Boolean(transfers&&beneficiary?.id===target),stake};
}

export function calculateChildInheritance(
  parent: CharacterState,
  isPosthumous = !parent.alive,
  childId?: string
): ChildInheritancePreview {
  const children = getPlayableChildren(parent);
  const eldest = [...children].sort((a, b) => (b.age ?? 0) - (a.age ?? 0))[0];
  const chosen = children.find((c) => c.id === parent.designatedHeirId);
  const reconciled = reconcileWillDirectives(parent);
  const directive = reconciled.directive;

  // Preserve the first listed heir for old families. Only fall back to the
  // oldest surviving child when an explicit designation no longer resolves.
  const beneficiaryId = chosen?.id ?? (parent.designatedHeirId ? eldest?.id : children[0]?.id);
  const target = childId ?? beneficiaryId;
  const primary = target === beneficiaryId;
  const orderedChildIds = getOrderedDistributionChildIds(children, beneficiaryId);
  const liability=estateLiabilities(parent);
  const debt=liability.total;
  const estate=liability.netCash;
  const gift =
    isPosthumous && reconciled.grantsInstitutionEndowment
      ? Math.min(10000, estate)
      : 0;
  const spouse = parent.relationships.some(isLivingSpouseRelationship);
  const count = Math.max(1, children.length);
  const pool = isPosthumous ? estate - gift : Math.floor(estate / 2);
  const reserve =
    isPosthumous && directive === 'spouse_and_heirs' && spouse ? Math.floor(pool / 2) : 0;
  const vault =
    reconciled.grantsEldestVaultBonus && isPosthumous
      ? Math.floor((pool - reserve) * 0.15)
      : 0;
  const balance = pool - reserve - vault;
  const base = !isPosthumous
    ? Math.floor(pool / count)
    : directive === 'galactic_charity'
      ? 0
      : directive === 'primary_heir'
        ? primary
          ? balance
          : 0
        : Math.floor(balance / count);
  const custodian = isPosthumous && primary && directive !== 'galactic_charity';
  const splitEqually =
    isPosthumous && (directive === 'equal_children' || directive === 'spouse_and_heirs');

  const uniqueStarships = [...new Set(parent.ownedStarshipIds ?? [])];
  // Exclude the free starter berth ('spaceport_bunk') so equal-split children don't trade a real property for a $0 bunk.
  const heritableAssetIds = [...new Set(parent.ownedAssetIds ?? [])].filter(
    (id) => id !== 'spaceport_bunk'
  );
  const ownedRealEstateIds = usablePropertyRecords(parent)
    .filter((p) => p.ownership === 'owned')
    .map((p) => p.id);
  const ownedVenueIds = (parent.ownedVenues ?? []).filter(v=>!v.companyOwned).map((v) => v.id);
  const company=companySuccession(parent,target,isPosthumous);
  const corporateVenues=company.receives?(parent.ownedVenues??[]).filter(v=>v.companyOwned).map(v=>v.id):[];

  const starshipIds = isPosthumous
    ? distributeEstateItems(uniqueStarships, orderedChildIds, target, splitEqually, custodian)
    : [];
  const assetIds = isPosthumous
    ? distributeEstateItems(heritableAssetIds, orderedChildIds, target, splitEqually, custodian)
    : [];
  const realEstatePropertyIds = isPosthumous
    ? distributeEstateItems(ownedRealEstateIds, orderedChildIds, target, splitEqually, custodian)
    : [];
  const venueIds =
    directive === 'galactic_charity'
      ? []
      : isPosthumous
        ? distributeEstateItems(ownedVenueIds, orderedChildIds, target, splitEqually, custodian)
        : distributeEstateItems(
            ownedVenueIds,
            orderedChildIds,
            target,
            directive !== 'primary_heir',
            primary
          );

  const testament = parent.sovereignHorizon?.testament;
  const trustReserve = Math.max(0, Math.round(testament?.trustReserveCredits ?? 0));
  const testamentDesignatedAlive = Boolean(
    testament?.designatedHeirId && children.some((c) => c.id === testament.designatedHeirId)
  );
  const trustTargetId = testamentDesignatedAlive ? testament?.designatedHeirId ?? undefined : beneficiaryId;
  const trustBonus =
    trustReserve > 0
      ? testamentDesignatedAlive
        ? target === trustTargetId
          ? trustReserve
          : 0
        : Math.floor(trustReserve / count)
      : 0;
  const vaultRecipientId = beneficiaryId ?? eldest?.id;

  return {
    debt,
    custodian,
    gift,
    beneficiaryId,
    directive,
    creditsShare: base + (target === vaultRecipientId ? vault : 0) + trustBonus,
    starshipIds,
    assetIds,
    realEstatePropertyIds,
    venueIds:[...venueIds,...corporateVenues],
    isPosthumous,
    childrenCount: children.length,
    trustBonus,
  };
}

/**
 * Generates an interactive Age 50+ Succession & Estate Preview summarizing net estate after debt,
 * unified will rules, designated & backup heirs, Force potential, and exact Continue-as-Child transfer numbers.
 */
export function getSuccessionReadinessPreview(
  parent: CharacterState,
  catalog: GameCatalog
): SuccessionReadinessPreview {
  const children = getPlayableChildren(parent);
  const sortedByAge = [...children].sort((a, b) => (b.age ?? 0) - (a.age ?? 0));
  const reconciledWill = reconcileWillDirectives(parent);

  const chosen = children.find((c) => c.id === parent.designatedHeirId);
  const usingBackupFallback = Boolean(parent.designatedHeirId && !chosen && sortedByAge[0]);
  const primaryHeir = chosen ?? (parent.designatedHeirId ? sortedByAge[0] : children[0]);
  const backupHeir = sortedByAge.find((c) => c.id !== primaryHeir?.id);

  const parentBalance=estateBalanceDisclosure(parent);
  const grossCredits = Math.max(0, parentBalance.signedCredits);
  const liability=estateLiabilities(parent);
  const totalDebt=liability.total;
  const netEstate=liability.netCash;
  const institutionEndowmentGift = reconciledWill.grantsInstitutionEndowment
    ? Math.min(10000, netEstate)
    : 0;

  const livingSpouse = parent.relationships.find(isLivingSpouseRelationship) ?? null;
  const poolAfterGift = Math.max(0, netEstate - institutionEndowmentGift);
  const spouseReserve =
    reconciledWill.directive === 'spouse_and_heirs' && livingSpouse
      ? Math.floor(poolAfterGift / 2)
      : 0;

  const charityAllocation =
    reconciledWill.directive === 'galactic_charity'
      ? Math.max(0, poolAfterGift - spouseReserve)
      : 0;

  const upbringingEcho = (v: number) => Math.round((v - 50) * 0.12);
  const parentCurrentPlanet = getCurrentPlanet(parent, catalog);



  const heirs: SuccessionHeirPreviewEntry[] = children.map((child) => {
    const posthumousPreview = calculateChildInheritance(parent, true, child.id);
    const earlyTransferPreview = calculateChildInheritance(parent, false, child.id);
    const childSpecies = successionChildSpecies(parent, child, catalog);
    const childAge = Math.max(0, child.age ?? 0);
    const isYouth = childAge < ADULT_AGE;
    const ageBoost = Math.min(20, Math.floor(childAge * 1.1));
    const bonus = child.mentorStatBonuses ?? {};
    const charityStat = reconciledWill.grantsCharityBonus ? 5 : 0;

    const currentPlanetObj=child.currentPlanetId?getPlanetById(catalog,child.currentPlanetId):undefined;
    const currentPid=currentPlanetObj?.id??'unknown';
    const currentHomeworld=currentPlanetObj?.name??'Current world not recorded';

    return {
      childId: child.id,
      name: child.name,
      age: childAge,
      species: child.species,
      gender: child.gender,
      affinity: child.affinity,
      birthHomeworld: child.birthPlanetId?getPlanetById(catalog,child.birthPlanetId)?.name??child.birthHomeworld??'Not recorded':child.birthHomeworld??'Not recorded',
      currentPlanetId: currentPid,
      currentHomeworld,
      isOnParentPlanet: !!currentPlanetObj&&currentPid === (parentCurrentPlanet?.id ?? parent.currentPlanetId),
      forceSensitive: Boolean(child.forceSensitive),
      mentorshipPoints: child.mentorshipPoints ?? 0,
      canMentorThisYear:
        !mentorDynastyChildLock(parent,child.id,catalog),
      isDesignatedHeir: child.id === parent.designatedHeirId,
      isEffectiveBeneficiary: child.id === primaryHeir?.id,
      isBackupHeir: child.id === backupHeir?.id,
      posthumousPreview,
      earlyTransferPreview,
      startingStatsEstimate: {
        intellect: clamp(
          (isYouth ? 14 : 24) +
            ageBoost +
            upbringingEcho(parent.stats.intellect) +
            (childSpecies?.statModifiers.intellect ?? 0) +
            (bonus.intellect ?? 0) +
            charityStat,
          10,
          100
        ),
        combat: clamp(
          (isYouth ? 10 : 22) +
            ageBoost +
            upbringingEcho(parent.stats.combat) +
            (childSpecies?.statModifiers.combat ?? 0) +
            (bonus.combat ?? 0),
          10,
          100
        ),
        charisma: clamp(
          (isYouth ? 16 : 24) +
            ageBoost +
            upbringingEcho(parent.stats.charisma) +
            (childSpecies?.statModifiers.charisma ?? 0) +
            (bonus.charisma ?? 0) +
            charityStat,
          10,
          100
        ),
        forceLevel: child.forceSensitive
          ? clamp((isYouth ? 14 : 24) + 5 + (bonus.forceLevel ?? 0), 10, 100)
          : 0,
      },
    };
  });

  return {
    age: parent.age,
    isAge50Plus: parent.age >= 50,
    hasLivingChildren: children.length > 0,
    reconciledWill,
    grossCredits,
    parentBalance,
    totalDebt,
    publicRestitution:liability.publicRestitution,
    netEstate,
    institutionEndowmentGift,
    institutionName: parent.legacyInstitution?.name ?? null,
    spouseReserve,
    livingSpouseName: livingSpouse?.name ?? null,
    charityAllocation,
    primaryHeirId: primaryHeir?.id,
    primaryHeirName: primaryHeir?.name ?? null,
    backupHeirId: backupHeir?.id,
    backupHeirName: backupHeir?.name ?? null,
    usingBackupFallback,
    starshipsCount: new Set(parent.ownedStarshipIds ?? []).size,
    assetsCount:
      new Set((parent.ownedAssetIds ?? []).filter((id) => id !== 'spaceport_bunk')).size +
      usablePropertyRecords(parent).filter((p) => p.ownership === 'owned').length +
      (parent.ownedVenues ?? []).length,
    hasStronghold: Boolean(parent.stronghold),
    testamentTrustCredits: Math.max(0, Math.round(parent.sovereignHorizon?.testament?.trustReserveCredits ?? 0)),
    testamentMotto: parent.sovereignHorizon?.testament?.motto ?? null,
    heirs,
  };
}
