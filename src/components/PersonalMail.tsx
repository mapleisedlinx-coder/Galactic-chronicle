import { useState } from 'react';
import { temperament } from '../engine/sharedLife';
import { ChevronDown, ChevronUp, Heart } from 'lucide-react';
import { socialLock } from '../engine/closeTies';
import { answerPersonalMail, personalMail } from '../engine/personalMail';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './workMail.css';

export function PersonalMail({ state, commit, catalog, onReceipt }: { state: CharacterState; catalog: GameCatalog; onReceipt: (show: boolean) => void; commit: ExpansionCommitFn }) {
  const [open, setOpen] = useState(true);
  const [index, setIndex] = useState(0);
  const [receipt, setReceipt] = useState<{ name: string; message: string }>();
  const items = personalMail(state, catalog);
  const item = items[index] ?? items[0];
  if ((!item && !receipt) || !state.alive || state.prison || !commit) return null;
  const lock = socialLock(state);
  function answer(option: number) {
    const result = answerPersonalMail(state, item.key, option, catalog);
    if (!result) return;
    onReceipt(true);
    setReceipt({ name: item.person.name, message: result.message });
    setIndex(0);
    commit(result.state, result.message, 'confirm');
  }
  return <section className="gc-mail personal-mail" aria-label="Personal mail" data-testid="personal-mail">
    <button type="button" className="wm-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className="wm-seal"><Heart size={19}/></span>
      <span>
        <small>Personal mail · {receipt ? 'Replied' : item.person.name}</small>
        <strong>{receipt?.name ?? item.title}</strong>
      </span>
      {open ? <ChevronUp size={17}/> : <ChevronDown size={17}/>}
    </button>
    {open && <div className="wm-body">
      {receipt ? <>
        <p role="status">{receipt.message}</p>
        <button type="button" className="wm-next" onClick={() => { setReceipt(undefined); onReceipt(false); }}>
          {items.length ? 'Next message' : 'Done'}
        </button>
      </> : <>
        <div className="wm-from">
          <strong>{temperament(item.person)} · Free reply (0 cr · 0 AP)</strong>
          {items.length > 1 && <button type="button" className="wm-next"
            onClick={() => setIndex((items.indexOf(item) + 1) % items.length)}>
            Next · {items.indexOf(item) + 1}/{items.length}
          </button>}
        </div>
        <p className="wm-past">{item.context ?? ('Age ' + item.age + ' · ' + item.person.name + ' · ' + item.person.role)}</p>
        <p>{item.text}</p>
        <div className="wm-options">
          {item.options.map((choice, i) =>
            <button type="button" data-testid={'reply-' + item.topic + '-' + i} className="wm-option" key={choice.label} disabled={!!lock} onClick={() => answer(i)}>
              {choice.label}
              <small>{choice.effect ?? (choice.affinity ? (choice.affinity > 0 ? '+' : '') + choice.affinity + ' affinity' : choice.morale ? 'Morale' : choice.charisma ? 'Charisma' : 'Intellect')}</small>
            </button>
          )}
        </div>
        {lock && <p role="status" className="wm-warning">{lock}</p>}
      </>}
    </div>}
  </section>;
}
