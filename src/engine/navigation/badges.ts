import type { CharacterState, GameCatalog } from '../types';
import { getPlayableChildren } from '../enginePrimitives';
import type { PrimaryTabId } from './tabs';
import type { TabBadgeItem, TabBadgeInfo } from './preferences';
import {readNavigationAttention,type NavigationAttention} from './attention';

export function computeTabBadges(
  state: CharacterState,
  catalog: GameCatalog,
  unreadEventNotice: 'galactic' | 'character' | null = null,
  attention:NavigationAttention=readNavigationAttention(state,catalog)
): Record<PrimaryTabId, TabBadgeInfo> {
  const buildBadge = (
    id: PrimaryTabId,
    count: number,
    alert: boolean,
    label: string | null,
    items: TabBadgeItem[]
  ): TabBadgeInfo => {
    const reasons = items.map((item) => item.text);
    return {
      id,
      count,
      alert,
      label,
      reasons,
      summary: reasons.length > 0 ? reasons.join(' · ') : null,
      items,
    };
  };

  if (!state.alive) {
    const hasLivingHeir = getPlayableChildren(state).some((c) => c.alive !== false);
    const selfItems: TabBadgeItem[] = hasLivingHeir
      ? [
          {
            text: 'Living heir ready to continue dynasty',
            targetTab: 'self',
            targetSubTab: 'family',
            scrollTargetId: 'life-social',
          },
        ]
      : [];
    return {
      chronicle: buildBadge('chronicle', 0, false, null, []),
      self: buildBadge('self', hasLivingHeir ? 1 : 0, false, hasLivingHeir ? 'Heir' : null, selfItems),
      path: buildBadge('path', 0, false, null, []),
      galaxy: buildBadge('galaxy', 0, false, null, []),
      assets: buildBadge('assets', 0, false, null, []),
    };
  }

  const youthItems = attention.youth.badges;

  const chronicleCount = unreadEventNotice ? 1 : 0;
  const chronicleAlert = unreadEventNotice === 'galactic';
  const chronicleItems: TabBadgeItem[] =
    unreadEventNotice === 'galactic'
      ? [
          {
            text: 'Unread galactic event',
            targetTab: 'chronicle',
            targetSubTab: 'feed',
            scrollTargetId: 'chronicle-log',
            urgent: true,
          },
        ]
      : unreadEventNotice === 'character'
        ? [
            {
              text: 'Unread personal event',
              targetTab: 'chronicle',
              targetSubTab: 'feed',
              scrollTargetId: 'chronicle-log',
            },
          ]
        : [];

  const empty=(id:PrimaryTabId)=>buildBadge(id,0,false,null,[]);
  const chronicle=buildBadge('chronicle',chronicleCount,chronicleAlert,unreadEventNotice?'New':null,chronicleItems);
  if(attention.decision){
    const d=attention.decision;
    return {chronicle,self:buildBadge('self',1,true,'Decision',[{text:d.title,targetTab:'self',targetSubTab:'overview',urgent:true,status:'mandatory'}]),path:empty('path'),galaxy:empty('galaxy'),assets:empty('assets')};
  }
  if(state.prison){return {chronicle,self:buildBadge('self',1,true,'Cell',[{text:`Incarcerated (${state.prison.yearsRemaining} yr left)`,targetTab:'self',targetSubTab:'cell',scrollTargetId:'life-prison',urgent:true,status:'review'}]),path:empty('path'),galaxy:empty('galaxy'),assets:empty('assets')};}
  const promoEligible=attention.promotionReady&&(!attention.promotionReminder||attention.validOffer);
  const promotionPending=attention.promotionReminder;
  const espionageCritical=attention.espionage;
  const activeBounty=Number(attention.bounty);
  const activeHeist=Number(attention.heist);
  const buybackCount=attention.buybacks.length;
  const assetAlerts=attention.optional?Number(Boolean(state.pendingCourtMartial))+buybackCount:0;
  const hasFreightManifest=!!attention.freight;
  const assetCount=Number(!!state.pendingCourtMartial&&attention.optional)+Number(buybackCount>0)+Number(hasFreightManifest);
  const assetItems: TabBadgeItem[] = [];
  if (attention.optional) {
    if (state.pendingCourtMartial) {
      assetItems.push({
        text: 'Review court-martial summons',status:'review',
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'recovery-and-alias-panel',
        urgent: true,
      });
    }
    if (buybackCount > 0) {
      assetItems.push({
        status:'review',
        text: buybackCount === 1 ? '1 active asset lien' : `${buybackCount} active asset liens`,
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'recovery-and-alias-panel',
        urgent: true,
      });
    }
    if (hasFreightManifest) {
      assetItems.push({
        text: 'Review active freight manifest',status:'review',
        targetTab: 'assets',
        targetSubTab: 'wealth',
        scrollTargetId: 'trade-winds',
      });
    }
  }

  const urgentFrontline = Boolean(attention.front?.urgent);
  const sovereignAgendaSnap = attention.agenda;
  const sovereignAgendaPending = Boolean(
    sovereignAgendaSnap?.actionable
  );
  const sovereignAgendaAlert = Boolean(
    sovereignAgendaPending &&
      ((sovereignAgendaSnap?.stabilityScore??100) < 55 || (sovereignAgendaSnap?.effectiveTier??0) >= 15)
  );
  const pathItems: TabBadgeItem[] = [];
  if (sovereignAgendaPending) {
    pathItems.push({
      status:'actionable',
      text: sovereignAgendaSnap?.agenda?.isEmergency
        ? 'Stability crisis awaiting decree'
        : 'Yearly Sovereign Agenda awaiting decree',
      targetTab: 'path',
      targetSubTab: 'supremacy',
      scrollTargetId: 'yearly-sovereign-agenda-card',
      urgent: sovereignAgendaAlert,
    });
  }
  if (promoEligible || promotionPending) {
    pathItems.push({
      text: promoEligible?'Promotion eligible':'Review or dismiss promotion reminder',
      status:promotionPending?'deferrable':'actionable',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'career-assignment-section',
      urgent: promoEligible,
    });
  }
  if (espionageCritical) {
    pathItems.push({
      text: 'Espionage cover critical',status:'review',
      targetTab: 'path',
      targetSubTab: 'fleet_covert',
      scrollTargetId: 'career-espionage-section',
      urgent: true,
    });
  }
  if (activeBounty > 0) {
    pathItems.push({
      text: 'Review active bounty contract',status:'review',
      targetTab: 'path',
      targetSubTab: 'missions',
      scrollTargetId: 'activities-bounty-guild-section',
      urgent: true,
    });
  }
  if (activeHeist > 0) {
    pathItems.push({
      text: 'Review active heist operation',status:'review',
      targetTab: 'path',
      targetSubTab: 'syndicate',
      urgent: true,
    });
  }
  if (urgentFrontline) {
    pathItems.push({
      text: 'Urgent frontline alert',status:'review',
      targetTab: 'path',
      targetSubTab: 'duty',
      scrollTargetId: 'frontlines',
      urgent: true,
    });
  }
  pathItems.push(...youthItems.map(item=>({...item,status:'actionable' as const})));

  const pathCount=pathItems.length;
  const activeSiegesCount=attention.sieges.length;
  const activeConquestCount=attention.conquest?1:0;
  const openFlashpointsCount=attention.flashpoints.length;
  const galaxyCount=Number(activeSiegesCount>0)+activeConquestCount+Number(openFlashpointsCount>0);
  const galaxyItems: TabBadgeItem[] = [];
  if (activeSiegesCount > 0) {
    galaxyItems.push({
      status:'review',
      text: activeSiegesCount === 1 ? '1 active siege' : `${activeSiegesCount} active sieges`,
      targetTab: 'galaxy',
      targetSubTab: 'factions',
      scrollTargetId: 'factions-sieges',
      urgent: true,
    });
  }
  if (activeConquestCount > 0) {
    galaxyItems.push({
      text: 'Active planetary conquest',status:'review',
      targetTab: 'galaxy',
      targetSubTab: 'factions',
      scrollTargetId: 'factions-sieges',
      urgent: true,
    });
  }
  if (openFlashpointsCount > 0) {
    galaxyItems.push({
      status:'actionable',
      text:
        openFlashpointsCount === 1
          ? '1 canon flashpoint available'
          : `${openFlashpointsCount} canon flashpoints available`,
      targetTab: 'galaxy',
      targetSubTab: 'timeline',
      scrollTargetId: 'galaxy-canon-divergence',
    });
  }

  const questReadyCount=attention.companions.length;
  const hasIllness=Boolean(state.deepLife?.activeIllnesses.length);
  const medicalAlert=attention.medicalAlert;
  const selfCount=Number(medicalAlert)+Number(questReadyCount>0);
  const selfItems: TabBadgeItem[] = [];
    if (medicalAlert) {
      const illnessOnly = hasIllness && !state.activeInjury && state.stats.health >= 75;
      const medText =
        state.activeInjury && hasIllness
          ? 'Injury & illness need treatment'
          : state.activeInjury
            ? 'Active injury needs treatment'
            : hasIllness
              ? 'Active illness needs treatment'
              : 'Low health (below 75)';
      selfItems.push({
        text: medText,
        status:illnessOnly||attention.medbay.lock||!attention.optional?'review':'actionable',
        targetTab: 'self',
        targetSubTab: 'living',
        scrollTargetId: illnessOnly ? 'deep-life-wellness' : 'medbay-recovery-panel',
        urgent: true,
      });
    }
    if (questReadyCount > 0) {
      selfItems.push({
        status:'actionable',
        text: questReadyCount === 1 ? '1 companion quest ready' : `${questReadyCount} companion quests ready`,
        targetTab: 'self',
        targetSubTab: 'family',
        scrollTargetId: 'life-living-companions',
      });
    }

  const result={
    chronicle: buildBadge(
      'chronicle',
      chronicleCount,
      chronicleAlert,
      unreadEventNotice ? 'New' : chronicleCount > 0 ? String(chronicleCount) : null,
      chronicleItems
    ),
    self: buildBadge(
      'self',
      selfCount,
      medicalAlert,
      selfCount > 0 ? String(selfCount) : null,
      selfItems
    ),
    path: buildBadge(
      'path',
      pathCount,
      espionageCritical ||
        promoEligible ||
        activeBounty > 0 ||
        activeHeist > 0 ||
        sovereignAgendaAlert,
      promoEligible ? 'Rank' : pathCount > 0 ? String(pathCount) : null,
      pathItems
    ),
    galaxy: buildBadge(
      'galaxy',
      galaxyCount,
      activeSiegesCount > 0 || activeConquestCount > 0,
      galaxyCount > 0 ? String(galaxyCount) : null,
      galaxyItems
    ),
    assets: buildBadge(
      'assets',
      assetCount,
      assetAlerts > 0,
      assetCount ? String(assetCount) : null,
      assetItems
    ),
  };
  for(const tab of Object.keys(result) as PrimaryTabId[]) if(!attention.visibleTabs.includes(tab))result[tab]=empty(tab);
  return result;
}
