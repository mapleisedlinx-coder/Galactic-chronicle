import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Mail, MailOpen, Stamp } from 'lucide-react';
import { socialLock } from '../engine/closeTies';
import { answerWorkMail, workMail } from '../engine/workMail';
import { playDatapadTone } from '../engine/sound';
import type { CharacterState, GameCatalog } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './workMail.css';

const labels = { decision:'On shift', outcome:'Decision ready', letter:'Word gets around' };

export function WorkMail({state:s, catalog, commit, onReceipt}: {
  state: CharacterState; catalog: GameCatalog; onReceipt: (show: boolean) => void; commit: ExpansionCommitFn;
}) {
  const items=workMail(s,catalog);
  const [selected,select]=useState('');
  const [expanded,toggle]=useState<boolean>();
  const [receipt,setReceipt]=useState<{title:string;body:string}>();
  const item=items.find(v=>v.key===selected) ?? items[0];
  if ((!item && !receipt) || !commit || s.prison || !s.alive || s.sandboxRules?.challenge != null) return null;
  const open=expanded ?? true;
  const lock=socialLock(s);
  const title=receipt?.title ?? item?.title;
  const next=()=> {
    toggle(true);
    select(items[(items.indexOf(item)+1)%items.length].key);
    setReceipt(undefined);
  };
  function answer(id:string) {
    const res=answerWorkMail(s,catalog,item.key,id);
    if (!res.success) return;
    playDatapadTone('confirm');
    onReceipt(true);
    setReceipt({title:item.title,body:res.message});
    select('');
    toggle(true);
    commit(res.state,res.message,'confirm');
  }
  return <section className="gc-mail" aria-label="Work mail" data-testid="work-mail">
    <button type="button" className="wm-head" onClick={()=>toggle(!open)} aria-expanded={open} data-testid="wm-toggle">
      <span className="wm-seal">{open ? <MailOpen size={19}/> : <Mail size={19}/>}</span>
      <span>
        <small>Work mail · {receipt ? 'Filed' : labels[item.kind]}</small>
        <strong>{title}</strong>
      </span>
      {open ? <ChevronUp size={17}/> : <ChevronDown size={17}/>}
    </button>
    {open && <div className="wm-body">
      {receipt ? <>
        <p role="status" data-testid="wm-result">{receipt.body}</p>
        <button type="button" className="wm-next" data-testid="wm-done"
          onClick={()=>{setReceipt(undefined);onReceipt(false);toggle(!!items.length)}}>
          {items.length ? 'Next message' : 'Done'} <ArrowRight size={15}/>
        </button>
      </> : <>
        <div className="wm-from">
          <strong>{item.source}</strong>
          {items.length>1 && <button type="button" className="wm-next" data-testid="wm-next" aria-label="Next message" onClick={next}>
            {items.indexOf(item)+1} / {items.length} <ArrowRight size={15} aria-hidden/>
          </button>}
        </div>
        {item.history && <p className="wm-past" data-testid="wm-history">{item.history}</p>}
        <p>{item.text}</p>
        <div className="wm-options">
          {item.choices.map(o=>
            <button key={o.id} type="button" className="wm-option" data-testid={'wm-'+o.id}
              disabled={!!lock || !!o.lock} onClick={()=>answer(o.id)}>
              {o.reason && <span className="wm-reason"><Stamp size={13} aria-hidden/>{o.reason}</span>}
              {o.label}
              <small>{o.detail}</small>
              {o.lock && <small className="wm-warning">{o.lock}</small>}
            </button>
          )}
        </div>
        {lock ? <p role="status" className="wm-warning">{lock}</p> :
          item.kind === 'letter' && <small>{(s.workplace?.salaryBonusPct ?? 0)<30 ?
            'A reference adds up to 15 percentage points to your next raise attempt, capped at 92%.' :
            'At maximum pay, you get 350 cr instead of a reference.'}</small>}
      </>}
    </div>}
  </section>;
}
