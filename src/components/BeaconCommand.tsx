import { CommandTable } from './CommandTable';
import React, { useContext, useState } from 'react';
import {
  ChevronDown,
  Crosshair,
  Fuel,
  RadioTower,
  ShieldCheck,
  Users,
  GraduationCap,
} from 'lucide-react';
import {
  beaconBrief,
  chapters,
  drill,
  memorialId,
  salute,
  takeExam,
  type Order,
} from '../engine/beacon';
import { formatGalacticYear } from '../engine/enginePrimitives';
import { DirectoryContext } from './wayfinding';
import type { ExpansionCommitFn } from './ExpansionPanels';
import type { CharacterState, GameCatalog, MilitaryDeploymentOption } from '../engine/types';
import './beacon.css';

type Props = {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  deploy: (deployment: MilitaryDeploymentOption) => void;
};

export function BeaconCommand({ state: s, catalog: c, commit, deploy }: Props) {
  const brief = beaconBrief(s, c);
  const directory = useContext(DirectoryContext);
  const [choice, select] = useState<{ order: Order; attempt: number }>();
  const [expanded, setExpanded] = useState(() => Boolean(s.beacon && s.beacon.stage < 3));
  const memorials = s.militaryCombat?.kiaMemorials ?? [];
  const b = brief?.b ?? s.beacon;
  if (!b && !memorials.length) return null;
  const plan =
    brief?.plans.find((p) => choice?.order === p.id && choice.attempt === b?.sorties) ??
    brief?.plans[0];
  const save = (next: CharacterState, message?: string) => {
    if (next !== s) commit(next, message ?? next.beacon?.last ?? 'Log updated', 'confirm');
  };
  const order = brief?.stage && plan;
  const court = directory.find((d) => d.id === 'jump-tribunal' && !d.locked);
  return (
    <section
      data-testid="beacon-command"
      id="beacon-command"
      className="bc"
      aria-label="The Ninth Beacon"
      data-collapsed={!expanded}
    >
      <button type="button" className="bc-toggle" aria-expanded={expanded}
        data-testid="beacon-toggle" onClick={() => setExpanded(!expanded)}>
        <RadioTower size={18} />
        <span>{expanded ? 'Rescue campaign' : 'The Ninth Beacon'}</span>
        <small>{s.beacon ? s.beacon.rescued + '/36 safe' : brief ? 'Briefing' : 'Last watch'}</small>
        <ChevronDown size={17} />
      </button>
      {expanded && <>
      {b && (
        <>
          <header
            className="bc-sky"
            style={{
              backgroundImage:
                'linear-gradient(90deg,#06101fe8,#06101f18),linear-gradient(0deg,#06101ff5,transparent),url(./art/' +
                (brief?.theater === 'ground' ? 'storm' : 'orbit') +
                '.webp)',
            }}
          >
            <small>
              {b.place} · {formatGalacticYear(s.currentYear)}
            </small>
            <h2>The Ninth Beacon</h2>
            <div className="bc-track" aria-label={b.stage + ' of 3 missions complete'}>
              {chapters.map((ch, i) => (
                <span
                  key={i}
                  aria-current={i === b.stage ? 'step' : undefined}
                  data-done={i < b.stage}
                >
                  <b>{i < b.stage ? '✓' : '0' + (i + 1)}</b>
                  {['Signal', 'Shuttle', 'Last lift'][i]}
                </span>
              ))}
            </div>
          </header>
          <div className="bc-stores">
            <span>
              <Users size={15} />
              {b.rescued}/36 safe
            </span>
            <span>
              <Fuel size={15} />
              {b.fuel} fuel
            </span>
            <span>
              <Crosshair size={15} />
              {b.ammo} ammo
            </span>
          </div>
          <div className="bc-body">
            {b.last && (
              <p className="bc-result" role="status">
                {b.last}
              </p>
            )}
            {b.stage === 3 ? (
              <p>
                Campaign complete · {b.sorties} deployments · +{Math.floor(b.rescued / 6)} family
                standing. Your log is in the family archive.
              </p>
            ) : !brief ? (
              <p>Return to an active military role to resume this campaign.</p>
            ) : (
              order && (
                <>
                  <small>
                    {brief.rank} order · {brief.stage[brief.theater]}
                  </small>
                  <h3>{brief.stage.title}</h3>
                  <p>{brief.stage.story}</p>
                  <CommandTable<Order> era={s.eraId} faction={s.factionId} space={brief.theater === 'space'}
                    lanes={brief.plans.map(p => ({ ...p, readout: p.capacity+' seats · '+p.fuel+' fuel · '+p.ammo+' ammo' }))}
                    selected={order.id} pick={id => select({order:id, attempt:b.sorties})} />
                  <div role="group" aria-label="Choose an order" className="bc-plans">
                    {brief.plans.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={order.id === p.id}
                        data-testid={'beacon-order-' + p.id}
                        onClick={() => select({ order: p.id, attempt: b.sorties })}
                      >
                        <span>
                          <b>{p.label}</b>
                          <em>{p.capacity} seats</em>
                        </span>
                        <span>
                          {p.fuel} fuel · {p.ammo} ammo{' '}
                          <span>
                            +{p.attack} ATK · +{p.defense}% DEF
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                  {order.id === 'seize' && (
                    <p className="bc-warning">
                      This takes all 12 seats away from civilians. Even a retreat costs 20 crew
                      trust and triggers a court-martial.
                    </p>
                  )}
                  {order.blocked && <p className="bc-warning">{order.blocked}</p>}
                  {court && (
                    <button className="bc-launch" onClick={court.action}>
                      Review the summons
                    </button>
                  )}
                  {!court && (
                    <button
                      type="button"
                      className="bc-launch"
                      data-testid="beacon-launch"
                      disabled={!!order.blocked}
                      onClick={() => deploy(order.deployment)}
                    >
                      <ShieldCheck size={17} /> {brief.stage[brief.theater]} · 1 action
                    </button>
                  )}
                  <p className="bc-note">
                    Victory fills the seats. A loss or retreat still uses supplies. Each year brings
                    2 fuel and 2 ammo, up to 6 each.
                  </p>
                </>
              )
            )}
            {brief?.stage && (
              <details className="bc-more" data-testid="beacon-roster">
                <summary>
                  Squad · {brief.trust} trust <ChevronDown size={16} />
                </summary>
                <p>
                  Drill once per year for 1 action. Gain 15 trust with one person and recover 1 fuel
                  and 1 ammo. The rank order needs 40 average trust on duty.
                </p>
                {brief.squad.map((v) => (
                  <div key={v.id} className="bc-member">
                    <div>
                      <b>{v.name}</b>
                      <p>
                        {v.role} · {v.tours} tours · {v.trust} trust
                      </p>
                    </div>
                    {v.status === 'ready' ? (
                      <button
                        type="button"
                        data-testid={'drill-' + v.id}
                        onClick={() => save(drill(s, c, v.id))}
                        disabled={!!brief.offDuty || b.trained === s.currentYear}
                      >
                        {b.trained === s.currentYear ? 'Done' : 'Drill'}
                      </button>
                    ) : (
                      <span>{v.status === 'kia' ? 'Fallen' : 'Wounded'}</span>
                    )}
                  </div>
                ))}
                <p>Find returning squadmates in My Life → Overview → Family visits.</p>
              </details>
            )}
            {brief?.stage && (
              <details className="bc-more" data-testid="beacon-academy">
                <summary>
                  <GraduationCap size={17} />{' '}
                  {b.qualified ? 'Field qualified · +3 attack' : 'Officer examination'}
                  <ChevronDown size={16} />
                </summary>
                {b.qualified ? (
                  <p>
                    Your qualification strengthens the rank order through promotions and transfers.
                  </p>
                ) : b.exam === s.currentYear ? (
                  <p>Return next year for another attempt.</p>
                ) : (
                  <>
                    <p>
                      Two identical calls request the last tug. One is a distress flare. One carries
                      a coded passenger list. What do you check first?
                    </p>
                    <p>1 action · Pass for +5 merit and +3 rank order attack</p>
                    <button disabled={!!brief.offDuty} onClick={() => save(takeExam(s, c, 'burn'))}>
                      Follow the brighter flare
                    </button>
                    <button
                      disabled={!!brief.offDuty}
                      data-testid="beacon-exam"
                      onClick={() => save(takeExam(s, c, 'signal'))}
                    >
                      Verify the transponder codes
                    </button>
                  </>
                )}
              </details>
            )}
          </div>
        </>
      )}
      {memorials.length > 0 && (
        <div className="bc-body">
          <small>Last watch · Roll of honor</small>
          {memorials.map((m) => (
            <div className="bc-member" key={memorialId(m)}>
              <div>
                <b>{m.name}</b>
                <p>
                  {m.locationName} · {formatGalacticYear(m.year)} · {m.toursCompleted} tours
                </p>
              </div>
              {m.honored ? (
                <span>Honored</span>
              ) : (
                <button onClick={() => save(salute(s, memorialId(m)), 'Last watch · ' + m.name)}>
                  Hold vigil
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      </>}
    </section>
  );
}
