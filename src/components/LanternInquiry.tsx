import { useState } from 'react';
import { Archive, AudioLines, FileText, Scale, RadioTower } from 'lucide-react';
import { formatGalacticYear as year } from '../engine/enginePrimitives';
import { answerFile, collectEvidence, exhibits, fileInquiry, findings, investigation, proof,
  type Filing } from '../engine/lanternInquiry';
import { dockLock } from '../engine/dockside';
import type { CharacterState as Life } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import './lanternInquiry.css';

const icons = { voice: AudioLines, relay: RadioTower, books: FileText };
const stages = ['First lead', 'Second lead', 'Hearing', 'Ruling'];

function Station({ stage }: { stage: number }) {
  return <div className="inq-cover">
    <svg viewBox="0 0 344 108" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="lantern-planet" cx=".47" cy="0" r=".75">
          <stop stopColor="#ffce87"/><stop offset=".12" stopColor="#ae594b"/>
          <stop offset=".42" stopColor="#402e49"/><stop offset="1" stopColor="#131829"/>
        </radialGradient>
        <linearGradient id="lantern-steel" x2=".8" y2=".85">
          <stop stopColor="#b4f0f7"/><stop offset=".5" stopColor="#4e768c"/><stop offset="1" stopColor="#ffc587"/>
        </linearGradient>
      </defs>
      {Array.from({ length: 69 }, (_, i) => <circle key={i} cx={(i * 139) % 344} cy={(17 + i*i * 3) % 99}
        r={i % 7 ? .5 : 1} fill="#beebff" opacity={i % 3 ? .6 : .3}/>)}
      <circle cx="278" cy="277" r="198" fill="url(#lantern-planet)" stroke="#f9bc87"/>
      <g transform="translate(265 47) rotate(-24)">
        <g fill="none" stroke="#53768c">
          <ellipse rx="78" ry="27" strokeDasharray="3 4"/>
          <path d="M-58 0H56M-42 -14L42 14M-42 14L42 -14" strokeWidth="3"/>
          <ellipse rx="54" ry="17" strokeWidth="10" stroke="#102334"/>
          <ellipse rx="54" ry="17" stroke="url(#lantern-steel)" strokeWidth="6"/>
          <ellipse rx="54" ry="17" stroke="#071322" strokeWidth="4" strokeDasharray="13 2"/>
          <ellipse rx="54" ry="17" stroke="#ffd48d" strokeWidth="1.5" strokeDasharray="1 5"/>
        </g>
        <path d="M-2 -41H2L5 -18L12 -8V10L4 15L1 50H-1L-5 15L-12 10V-8L-5 -18Z" fill="#122436" stroke="url(#lantern-steel)"/>
        <path d="M-9 -5H9M-9 0H9M-9 5H9" stroke="#ffdd9f" strokeWidth="2"/>
        <circle cy="-40" r="3" fill={stage === 4 ? '#82ffcc' : '#ff9266'}/>
      </g>
    </svg>
    <div><small>Channel 04</small><h3>The Lantern<br/>Inquiry</h3></div>
  </div>;
}

export function LanternInquiry({s, commit}: {s: Life; commit: ExpansionCommitFn}) {
  const { file, leads, lock, waiver } = investigation(s);
  const [choice, select] = useState<Filing>();
  const score = proof(file);
  const complete = file.ruled != null;
  const stage = complete ? 4 : file.filing ? 3 : file.exhibits.length;
  const note = s.dock?.familyFile;
  const familyLock = dockLock(s) || (s.age < 18 ? 'Available at age 18.' : '');
  function apply(next: Life) {
    if (next !== s) {
      select(undefined);
      commit(next, next.chronicle[0].title, next.credits > s.credits ? 'credits' : 'confirm');
    }
  }
  return <section data-testid="inquiry" className="ck-card inq" aria-label="The Lantern Inquiry">
    <Station stage={stage}/>
    <ol className="inq-track" aria-label="Case progress">
      {stages.map((name, i) => <li key={name} data-complete={i < stage}
        aria-current={i === stage ? 'step' : undefined}>{name}</li>)}
    </ol>
    {note && <div className="ck-receipt" data-testid="inquiry-letter">
      <small><Archive size={15}/> {note.parent} · {year(note.year)}</small>
      <p>{findings[note.filing].outcome}</p>
      {note.reply ? <strong>{note.reply === 'archive' ? 'Copy in the station archive' : 'Family copy sold'}</strong> : <>
        <h3>What will you do with the family copy?</h3>
        {familyLock && <p>{familyLock}</p>}
        <button disabled={!!familyLock} onClick={() => apply(answerFile(s, 'archive'))}>Donate an anonymous copy · +5 morale</button>
        <button disabled={!!familyLock} onClick={() => apply(answerFile(s, 'sell'))}>Sell it · +500 cr · −3 morale</button>
      </>}
    </div>}
    {stage === 0 && <p>The station passed its last fire drill in ninety seconds. No one on the night shift heard an alarm. Pick two leads over two years, then take the case to the board.</p>}
    <div className="inq-score" aria-live="polite">
      <strong>Evidence · {score}/4</strong>
      <div aria-hidden="true">{[1,2,3,4].map(i => <i key={i} data-lit={score >= i}/>)}</div>
    </div>
    {exhibits(file).map(row => <article key={row.id} className="ck-receipt" data-testid={'exhibit-' + row.id}>
      <small>{year(row.year)} · {row.weight} {row.weight === 1 ? 'point' : 'points'}</small>
      <strong>{row.name}</strong><p>{row.text}</p>
    </article>)}
    {stage < 3 && <>
      <p>Public testimony requires 3 points. Each lead and the hearing cost one action, once per year. You can wait as long as you need.</p>
      {lock && <strong role="status">{lock}</strong>}
    </>}
    {stage < 2 && leads.map(lead => {
      const Icon = icons[lead.id];
      return <button key={lead.id} data-testid={'lead-' + lead.id} disabled={!!lead.lock}
        onClick={() => apply(collectEvidence(s, lead.id))}>
        <Icon size={17}/> {lead.label}
        <span>{lead.name} · +{lead.weight} {lead.weight === 1 ? 'point' : 'points'}
          {lead.cost ? ' · 250 cr' : lead.id === 'relay' && waiver ? ' · Fee waived' : ''}</span>
        {!lock && lead.lock && <span>{lead.lock}</span>}
      </button>;
    })}
    {stage === 2 && <>
      <h3><Scale size={19}/> Give your statement</h3>
      {(['publish', 'protect', 'settle'] as const).map(id => {
        const blocked = id === 'publish' && score < 3;
        return <button key={id} data-testid={'hearing-' + id} aria-pressed={choice === id}
          disabled={!!lock || blocked} onClick={() => select(id)}>
          {findings[id].label}<span>{findings[id].detail}</span>
          <span>{blocked ? 'Insufficient evidence' : findings[id].benefit}</span>
        </button>;
      })}
      {choice && <button className="inq-sign" disabled={!!lock} data-testid="inquiry-sign"
        onClick={() => apply(fileInquiry(s, choice))}>Confirm · {findings[choice].label} · 1 AP</button>}
    </>}
    {file.filing && <article className="ck-receipt" data-testid="inquiry-outcome">
      <small>{complete ? 'Ruling' : 'Filed'} · {year(file.ruled ?? file.filing.year)}</small>
      <h3>{findings[file.filing.id].label}</h3>
      <p>{complete ? findings[file.filing.id].outcome : 'The clerk stamps your copy. The board will rule next year.'}</p>
      <strong>{findings[file.filing.id].benefit}</strong>
      {complete && <p>Your next heir can donate or sell the family copy.</p>}
    </article>}
  </section>;
}
