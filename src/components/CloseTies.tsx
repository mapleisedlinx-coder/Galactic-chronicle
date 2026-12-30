import { isRemoteContact } from '../engine/personal/relationships';
import { actionCostLabel } from '../engine/actionCostLabel';
import { ProjectPlans } from './CommonGround';
import { canPlan } from '../engine/commonGround';
import { useState } from 'react';
import { AlertTriangle, BookOpen, ChevronDown, ChevronUp, Heart, MessageSquare, Users } from 'lucide-react';
import { hasHadDramaSceneThisYear } from '../engine/characterDrama';
import { getBonusApStatus, hasActionPoints } from '../engine/actionPoints';
import {
  answerTie,
  canInvite,
  getActiveWartimeCallback,
  honorAncestralTie,
  memory,
  resolveWartimeCallback,
  sanitizeCloseTieArchive,
  socialLock,
  tieContacts,
  tieStage,
  type TieAction,
} from '../engine/closeTies';
import { canCourtRelationship, courtCompanion } from '../engine/dynastySuccession';
import { runQuickSocialSpark, type QuickLifeActionResult } from '../engine/simulation/livingPulse';
import { tieStories } from '../engine/tieStories';
import type { CharacterState, GameCatalog } from '../engine/types';
import { CharacterAvatar } from './CharacterAvatar';
import { contactPortrait } from '../engine/contactPortrait';
import './closeTies.css';

interface Props {
  state: CharacterState;
  catalog: GameCatalog;
  dispatch: (result: QuickLifeActionResult) => void;
}

const stages = { new: 'Spend time', waiting: 'Next year', choose: 'Reply', return: 'Reunion', finished: 'Memory' };

export function CloseTies({ state: s, catalog, dispatch }: Props) {
  const people = tieContacts(s);
  const wartime = getActiveWartimeCallback(s);
  const archive = sanitizeCloseTieArchive(s.closeTieArchive) ?? [];
  const honoredThisGen = archive.some(e => e.honoredByHeirId === s.id);
  const due = people.filter(p => ['choose','return'].includes(tieStage(s,p))).length + (wartime ? 1 : 0);
  const possible = people.some(p => canPlan(s,p));
  const [open, setOpen] = useState(due > 0);
  const [selected, select] = useState('');
  const r = people.find(person => person.id === selected) ?? people[0];
  if (!r || s.sandboxRules?.challenge != null) return null;

  const t = memory(s,r);
  const story = t && tieStories[t.kind];
  const stage = tieStage(s,r);
  const lock = socialLock(s);
  const unlimited = !!s.sandboxRules?.unlimitedActions;
  const paid = !!lock || !hasActionPoints(s);
  const maxBonus = getBonusApStatus(s).capped;
  const price = actionCostLabel(s,1,0);
  const remote=isRemoteContact(s,r);
  const progress = !t ? 0 : stage === 'finished' ? 3 : t.path ? 2 : 1;
  const romance = canInvite(s,r) && canCourtRelationship(s,r) && r.friendsOnlyWith !== s.id;
  function reply(action: TieAction) {
    const result = answerTie(s, r.id, action);
    if (result.success) select(r.id);
    dispatch({ ...result, tone: result.success ? 'confirm' : 'alert' });
  }

  return <div className="gc-ties" data-testid="close-ties">
    <button type="button" className="ct-head" data-testid="ties-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <Users size={17} aria-hidden />
      <strong>Close Ties</strong>
      <span>{due ? due + ' waiting' : possible ? 'Build together' : 'Choose someone'}</span>
      {open ? <ChevronUp size={17}/> : <ChevronDown size={17}/>}
    </button>
    {open && <div className="ct-inner">
      {wartime && <div className="ct-wartime" data-testid="ties-wartime">
        <div className="ct-wartime-head">
          <AlertTriangle size={14} aria-hidden />
          <span>Wartime Callback · {wartime.crisisTitle}</span>
        </div>
        <strong>{wartime.script.headline} · {wartime.contact.name}</strong>
        <p>{wartime.script.prompt}</p>
        <button type="button" disabled={!!lock} data-testid="ties-war-accept"
          onClick={() => {
            const res = resolveWartimeCallback(s, wartime.contact.id, 'accept');
            dispatch({ ...res, tone: res.success ? 'confirm' : 'alert' });
          }}>
          {wartime.script.acceptLabel}<small>{wartime.script.acceptHint}</small>
        </button>
        <button type="button" disabled={!!lock} data-testid="ties-war-aid"
          onClick={() => {
            const res = resolveWartimeCallback(s, wartime.contact.id, 'send_aid');
            dispatch({ ...res, tone: res.success ? 'streak_up' : 'alert' });
          }}>
          {wartime.script.aidLabel}<small>{wartime.script.aidHint}</small>
        </button>
      </div>}

      <div className="ct-person">
        <CharacterAvatar size="sm" {...contactPortrait(s,catalog,r)} />
        <div>
          <select aria-label="Choose someone" data-testid="ties-person" value={r.id}
            onChange={e => select(e.target.value)}>
            {people.map(p => <option value={p.id} key={p.id}>
              {p.name} · {stages[tieStage(s,p)]}{canPlan(s,p) ? ' · Build' : ''}
            </option>)}
          </select>
          <div className="ct-bond">
            <span>{r.role}</span>
            <meter min={0} max={100} value={r.affinity} aria-label="Bond" />
            <span>{r.affinity} bond</span>
          </div>
        </div>
      </div>

      {t && story && <div className="ct-story" data-testid={'ties-' + stage}>
        <div className="ct-chapter">
          <span>Age {t.started} · {story.title}</span>
          <span aria-label={progress + ' of 3 chapters'}>{[1,2,3].map(n =>
            <i key={n} className={n <= progress ? 'lit' : ''} />)}</span>
        </div>
        <p>{story.opening}</p>
        {t.path && <p>Age {t.decided} · {story[t.path]}</p>}
        {stage === 'waiting' && <strong>{r.name} will be in touch next year.</strong>}
        {stage === 'choose' && <>
          <p>{story.question}</p>
          <button type="button" disabled={paid} onClick={() => reply('give')} data-testid="ties-give">
            {story.give}<small>{price} · Stronger bond and a favor next year{t.kind === 'rival' ? ' · Make peace' : ''}</small>
          </button>
          <button type="button" disabled={!!lock} onClick={() => reply('learn')} data-testid="ties-learn">
            {story.learn}<small>Free · 0 cr · 0 AP · Train {story.skill} next year</small>
          </button>
        </>}
        {t.path && (stage === 'return' || stage === 'finished') &&
          <p>{t.path === 'give' ? story.favor : story.lesson}</p>}
        {stage === 'return' && (t.path === 'give' ? <>
          {!unlimited && <button type="button" disabled={!!lock || maxBonus}
            data-testid="ties-collect" onClick={() => reply('collect')}>Call in the favor · +1 AP</button>}
          {maxBonus && !unlimited && <p>Annual bonus limit reached. You can keep this favor for next year.</p>}
          <button type="button" disabled={!!lock} data-testid="ties-remember" onClick={() => reply('remember')}>
            Enjoy the time together · +12 morale
          </button>
        </> : <button type="button" disabled={!!lock} data-testid="ties-collect" onClick={() => reply('collect')}>
          Practice together · {story.skill} and morale
        </button>)}
        {stage === 'finished' && <strong>Shared memory · Age {t.finished}</strong>}
      </div>}

      {(stage === 'new' || stage === 'finished') && <button type="button" data-testid="ties-visit" disabled={paid}
        onClick={() => {
          select(r.id);
          dispatch(runQuickSocialSpark(s, catalog, Math.random, r.id));
        }}>{remote ? "Holo-call" : "Spend time with"} {r.name} · {price}</button>}
      {!lock && s.age >= 8 && !hasHadDramaSceneThisYear(s, r.id) && (
        <button
          type="button"
          data-testid="close-ties-drama-btn"
          onClick={() => {
            document.dispatchEvent(
              new CustomEvent('open-character-drama', { detail: { contactId: r.id } })
            );
          }}
        >
          <MessageSquare size={14} aria-hidden /> Face-to-face scene with {r.name} · Free · 0 AP
        </button>
      )}
      {canPlan(s,r) && <ProjectPlans key={r.id} s={s} catalog={catalog} person={r} dispatch={dispatch}/>}
      {romance && <button type="button" data-testid="ties-court" className="ct-romance" disabled={paid}
        onClick={() => {
          select(r.id);
          const result = courtCompanion(s,r.id);
          dispatch({ ...result, tone: result.success ? 'streak_up' : 'alert' });
        }}><Heart size={14} aria-hidden /> Begin a romance · {price}</button>}

      {archive.length > 0 && <details className="ct-archive" data-testid="ties-archive">
        <summary>
          <BookOpen size={14} aria-hidden style={{ marginRight: 6 }} />
          House Ties Archive ({archive.length})
        </summary>
        <div className="ct-archive-list">
          {archive.map((entry, idx) => (
            <div className="ct-archive-row" key={entry.id}>
              <strong>{entry.title} · {entry.contactName}</strong>
              <p>{entry.author} · Age {entry.finishedAge}{entry.truceMade ? ' · Rival truce' : ''}</p>
              {entry.honoredByHeirId === s.id ? (
                <span className="ct-archive-done">Honored this generation</span>
              ) : !honoredThisGen ? (
                <button type="button" disabled={!!lock} data-testid={`ties-honor-${idx}`}
                  onClick={() => {
                    const res = honorAncestralTie(s, entry.id);
                    dispatch({ ...res, tone: res.success ? 'confirm' : 'alert' });
                  }}>
                  Honor family tie<small>Free · 0 cr · 0 AP · +8 morale, +350 cr, +8 bond with closest contact</small>
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </details>}

      {lock && <p role="status">{lock}</p>}
      {!lock && paid && (stage === 'new' || stage === 'finished') && <p>Advance a year to get more actions.</p>}
    </div>}
  </div>;
}
