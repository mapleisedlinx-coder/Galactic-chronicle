import { Specialty } from './CommandAndKin';
import React, { useState } from 'react';
import { Award, ChevronDown, ChevronRight, ChevronsUp, Star } from 'lucide-react';
import { dutyRoster, leads, serviceBrief, serve, staff } from '../engine/serviceRecord';
import { playDatapadTone } from '../engine/sound';
import { useCollapsiblePreference } from '../hooks/useCollapsiblePreference';
import type { CharacterState, JobData, PromotionBranchOption } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { MAX_MILITARY_DEPLOYMENTS_PER_YEAR } from '../engine/militaryCombat';
import {
  formatCampaignHonorTheaterLabel,
  formatGalacticYear,
  getAllCampaignVictoryRibbons,
} from '../engine/engine';
import './service.css';

const count = (n: number, label: string) => n + ' ' + label + (n === 1 ? '' : 's');
interface Props {
  state: CharacterState;
  job?: JobData;
  promotion: { options: PromotionBranchOption[] };
  commit: ExpansionCommitFn;
  openPromotion: () => void;
  deploy: React.ReactNode;
}
export function ServiceDesk({ state, job, promotion, commit, openPromotion, deploy }: Props) {
  const [page, select] = useState('Tour');
  const [isOpen, toggleOpen] = useCollapsiblePreference('menu_service_desk', true);
  const brief = serviceBrief(state, job);
  const roster = brief?.roster ?? dutyRoster(state);
  const log = brief?.log ?? state.serviceRecord;
  if (!log) return null;
  const next = promotion.options.find((o) => o.eligible) ?? promotion.options[0];
  const m = state.militaryCombat;
  const left = Math.max(0, MAX_MILITARY_DEPLOYMENTS_PER_YEAR - (m?.deploymentsUsedThisYear ?? 0));
  const branch = brief?.branch ?? log.lastBranch;
  const show = brief ? page : 'Record';
  const tabs = ['Tour', ...(deploy ? ['Deploy'] : []), 'Record'];
  return (
    <section
      className="svc"
      data-testid="service" data-wf-section="Military service"
      data-branch={branch}
      data-collapsed={isOpen ? 'false' : 'true'}
    >
      <header>
        <button
          type="button"
          className="svc-header-btn"
          data-testid="service-collapse-toggle"
          aria-expanded={isOpen}
          onClick={() => {
            playDatapadTone('nav');
            toggleOpen();
          }}
        >
          <div className="svc-crest">
            <Star size={16} fill="currentColor" />
            <ChevronsUp size={27} />
          </div>
          <div className="svc-header-copy">
            <small>
              {brief ? 'Active duty' : 'Veteran'} · {branch === 'combined' ? 'Joint command' : branch}
            </small>
            <h2>{brief ? job?.title : 'Service record'}</h2>
            <div>
              {brief && `Tier ${job?.rankTier}  ·  ${state.promotionMerit ?? 0} merit  ·  `}
              {count(
                log.ribbons.reduce((a, b) => a + b, 0),
                'ribbon',
              )}
            </div>
          </div>
          <span className="svc-chevron" aria-hidden="true">
            <ChevronDown size={16} className={isOpen ? 'svc-chevron-open' : ''} />
          </span>
        </button>
      </header>
      {isOpen && brief && (
        <nav aria-label="Military service">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              data-testid={'service-' + t}
              aria-pressed={page === t}
              onClick={() => select(t)}
            >
              {t}
              {t === 'Deploy' ? ' · ' + left : ''}
            </button>
          ))}
        </nav>
      )}
      {isOpen && show === 'Tour' && brief && (
        <div className="svc-content">
          {brief.used ? (
            <div role="status">
              <small>Assignment logged</small>
              <p>{log.last}</p>
              <b>Next year · {brief.title}</b>
            </div>
          ) : (
            <>
              <small>
                Tour {brief.n + 1} · {brief.tour} · {brief.step + 1}/3
              </small>
              <div className="svc-progress">
                {leads.map((i) => (
                  <i key={i} className={i <= brief.step ? 'lit' : ''} />
                ))}
              </div>
              <h3>{brief.title}</h3>
              <p>
                {brief.location} · {brief.body}
              </p>
              {brief.echo && <p className="svc-echo">{brief.echo}</p>}
              <div className="svc-note">
                {brief.blocked ||
                  (state.sandboxRules?.unlimitedActions ? 'Unlimited AP' : '1 AP') +
                    ' · ' +
                    (brief.bonus ? 'Deployment bonus applied (+2 merit)' : 'Deploy first for +2 merit')}
              </div>
              {brief.choices.map(({ i, label, merit, morale, credits, trusted }) => (
                <button
                  key={i}
                  type="button"
                  data-testid={'serve-' + i}
                  disabled={!!brief.blocked}
                  className="svc-option"
                  onClick={() => {
                    const updated = serve(state, job, i);
                    if (updated !== state)
                      commit(
                        updated,
                        brief.step === 2 ? 'Tour complete · Ribbon earned' : 'Assignment logged',
                        brief.step === 2 ? 'victory' : 'confirm',
                      );
                  }}
                >
                  <span>
                    <b>{label}</b>
                    <span>
                      {roster[i]}
                      {trusted ? ' ★' : ''} · +{merit} merit · +{morale} morale
                      {credits ? ' · +' + credits + ' cr' : ''}
                    </span>
                  </span>
                  <ChevronRight size={16} />
                </button>
              ))}
            </>
          )}
          {next && (
            <button type="button" className="svc-promo" data-testid="service-board" onClick={openPromotion}>
              <span>
                <small>Promotion board</small>
                <b>{next.targetJob.title}</b>
                <span>{next.eligible ? 'Ready to apply' : next.reasons[0]}</span>
              </span>
              <ChevronRight size={17} />
            </button>
          )}
        </div>
      )}
      {isOpen && show === 'Deploy' && deploy}
      {isOpen && show === 'Record' && (
        <div className="svc-content">
          <Specialty s={state} job={job} commit={commit}/>
          <small>Service history</small>
          <h3>
            {count(Math.floor(log.postings / 3), 'tour')} · {count(log.postings, 'assignment')}
          </h3>
          <p>
            Wins {m?.battlesWon ?? 0} · Losses {m?.battlesLost ?? 0} · Withdrawals{' '}
            {m?.battlesRetreated ?? 0} · Medals {m?.medals.length ?? 0}
          </p>
          {log.last && <p className="svc-echo">{log.last}</p>}
          <small>Unit roster</small>
          {leads.map((i) => (
            <div key={i} className="svc-member">
              <div>
                <b>{roster[i]}</b>
                <span>
                  {staff[i].role} · Trust {log.trust[i]}/3
                </span>
              </div>
              <div>
                <Award size={16} />
                {staff[i].ribbon} ×{log.ribbons[i]}
              </div>
            </div>
          ))}
          <p>
            Back an officer twice to earn their trust and +2 merit on future assignments with them. Each
            tour awards the ribbon of the officer you backed most. The last choice breaks a tie. Each
            ribbon type adds +1 merit with its officer.
          </p>
          {(() => {
            const campaignRibbons = getAllCampaignVictoryRibbons(state);
            if (campaignRibbons.length === 0) return null;
            return (
              <div data-testid="service-campaign-ribbons" className="space-y-1.5 pt-2 border-t border-white/10">
                <small>Sector Campaign Victory Ribbons ({campaignRibbons.length})</small>
                {campaignRibbons.map((r) => (
                  <div key={r.id} className="svc-member">
                    <div>
                      <b>{r.title}</b>
                      <span>
                        {r.sectorName} · {r.battleTitle}
                      </span>
                    </div>
                    <div>
                      <Award size={16} />
                      <span>
                        {formatCampaignHonorTheaterLabel(r.theater)} · {formatGalacticYear(r.yearEarned)}
                        {r.nemesisDefeated ? ' · Nemesis' : r.decisive ? ' · Decisive' : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
