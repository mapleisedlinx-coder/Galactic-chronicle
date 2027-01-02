import { actionCostLabel } from '../engine/actionCostLabel';
import { useState } from 'react';
import { canTakeFreeRoutine, hasActionPoints } from '../engine/actionPoints';
import { canVisit, socialLock } from '../engine/closeTies';
import { historyFor } from '../engine/sharedLife';
import { interactWithRelationship } from '../engine/simulation/relationships';
import { medbayPatchQuote, treatWoundsMedbay } from '../engine/simulation/medicalCare';
import { performFamilyCheckIn,familyCheckInContacts } from '../engine/daily/familyCheckIn';
import { conversations, hasEverydayChoice, relationshipOffer, smallOption, takeSmallAction } from '../engine/yearChoices';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CharacterAvatar } from './CharacterAvatar';
import { contactPortrait } from '../engine/contactPortrait';

interface Props {
  state: CharacterState;
  catalog: GameCatalog;
  commit: ExpansionCommitFn;
  onAction: () => void;
}

export function EverydayChoices({ state:s, catalog, commit, onAction }: Props) {
  const [id, select] = useState('');
  const [message, setMessage] = useState('');
  if (socialLock(s) || s.sandboxRules?.challenge != null) return null;
  const people = s.relationships.filter(canVisit);
  const person = people.find(r => r.id === id) ?? people.find(r => historyFor(s,r).estranged) ??
    people.find(r => r.affinity < 80) ?? people[0];
  const remaining = hasEverydayChoice(s);
  const rest = smallOption(s,'rest');
  const club = smallOption(s,'club');
  const gift = smallOption(s,'keepsake',person);
  const canCheckIn=familyCheckInContacts(s).length>0&&canTakeFreeRoutine(s,'check_in').allowed;
  const showCare = s.stats.health < 75 || !!s.activeInjury;
  const hasAP = hasActionPoints(s);
  const patch = medbayPatchQuote(s);
  const latest = person && historyFor(s,person).moments[0];
  const estranged = person && historyFor(s,person).estranged;
  function act(result: ReturnType<typeof takeSmallAction>) {
    setMessage(result.message);
    if (!result.success) return;
    onAction();
    commit(result.state,result.message,'confirm');
  }
  return <section id="everyday" className="everyday" aria-label="Everyday choices" data-testid="everyday">
    {showCare && <div className="everyday-care">
      <strong>{s.activeInjury?.name || 'Recovery'} · {s.stats.health}/100 health</strong>
      <p>A wound patch treats injuries · {actionCostLabel(s,patch.ap,patch.cost)}.
        {patch.lock&&` ${patch.lock}`}
        {s.activeInjury && !rest.lock && ' Rest alone won’t clear this injury.'}</p>
      <div className="everyday-buttons">
        {!patch.lock && <button type="button" onClick={() => act(treatWoundsMedbay(s,catalog))} data-testid="today-patch">
          Treat · {actionCostLabel(s,patch.ap,patch.cost)}
        </button>}
        {!rest.lock && <button type="button" data-testid="today-rest" onClick={() => act(takeSmallAction(s,'rest'))}>
          Rest · Free · 0 cr · 0 AP · +{Math.min(8,100-s.stats.health)} health
        </button>}
      </div>
    </div>}
    <div className="everyday-label">
      <strong>{!remaining ? 'Time together · Complete' : hasAP ? 'Time together' : 'Still free this year'}</strong>
      <span>{s.sandboxRules?.unlimitedActions ? 'Unlimited AP' : s.actionsRemaining + ' AP left'}</span>
    </div>
    {person && <>
      <div className="everyday-person">
        <CharacterAvatar size="sm" {...contactPortrait(s,catalog,person)} />
        <select aria-label="Talk to someone" data-testid="today-contact" value={person.id}
          onChange={e => { select(e.target.value); setMessage(''); }}>
          {people.map(r => <option key={r.id} value={r.id}>{r.name} · {r.role} · {r.affinity}/100</option>)}
        </select>
      </div>
      {estranged ? <p>Estranged · A deep talk reopens personal mail.</p> :
        latest && <p className="everyday-memory">Age {latest.age} · {latest.text}</p>}
      <div className="everyday-buttons">
        {s.age >= 3 && conversations.map(a => {
          const offer = relationshipOffer(s,person,a.id);
          return <button type="button" key={a.id} data-testid={'today-' + a.id}
            disabled={!!offer.lock} onClick={() => {
              select(person.id);
              act(interactWithRelationship(s,person.id,a.id));
            }}>
            {a.label}{offer.cost>0&&!s.sandboxRules?.unlimitedActions?' · '+offer.cost+' AP':''}{offer.lock==='Done this year'?' ✓':offer.lock?' · '+offer.lock:''}
          </button>;
        })}
        {!gift.lock && <button type="button" data-testid="today-keepsake" onClick={() => {
          select(person.id);
          act(takeSmallAction(s,'keepsake',person.id));
        }}>{gift.label}</button>}
      </div>
      {s.age >= 3 && <p>{!s.sandboxRules?.unlimitedActions&&relationshipOffer(s,person,'deep_talk').cost>0?'Compliment/argue free · Deep talk costs 1 AP · 0 cr':'Free · 0 cr · 0 AP'} · {s.sandboxRules?.unlimitedActions ? 'Unlimited conversations' : 'Each conversation once per person this year'}{!gift.lock && ' · One handmade gift'}</p>}
    </>}
    <div className="everyday-buttons">
      {canCheckIn && <button type="button" data-testid="today-check-in" onClick={() => act(performFamilyCheckIn(s))}>
        Family call · Free · 0 cr · 0 AP
      </button>}
      {!club.lock && <button type="button" data-testid="today-club" onClick={() => act(takeSmallAction(s,'club'))}>
        {club.label} · Free · 0 cr · 0 AP
      </button>}
      {!showCare && !rest.lock && <button type="button" data-testid="today-rest"
        onClick={() => act(takeSmallAction(s,'rest'))}>{rest.label} · Free · 0 cr · 0 AP</button>}
    </div>
    {!remaining && <p>Advance a year to refresh your free activities.</p>}
    {message && <p className="everyday-result" role="status" data-testid="today-result">{message}</p>}
  </section>;
}
