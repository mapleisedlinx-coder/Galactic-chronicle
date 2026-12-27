import { GitBranch } from 'lucide-react';
import { book, chooseBequest, dueAt, familyStory, hasClubReference, paths, type Chapter } from '../engine/turningPoints/record';
import { momentId } from '../engine/turningPoints/decisions';
import type { CharacterState as Life } from '../engine/types';

function Outcome({ chapter }: { chapter: Chapter }) {
  return <li><b>Age {chapter.age} · {chapter.label}</b><p>{chapter.outcome}</p></li>;
}

export function TurningPoints({ state, commit, open, available }: {
  state: Life; commit: (next: Life) => void; open: (id: string) => void; available: string[];
}) {
  const b = book(state);
  const h = b.inherited;
  const selected = familyStory(b);
  if (!h && !b.stories.length) return null;
  function next(id: string, age: number) {
    if (state.age < age) return <small>Returns at age {age}</small>;
    if (!available.includes(id)) return <small>Finish the current decision first</small>;
    return <button type="button" onClick={() => open(id)} data-testid={'read-' + id}>Decide now →</button>;
  }
  return <details className="turns" data-testid="turning-points">
    <summary><GitBranch size={16} aria-hidden/> The Butterfly Effect · {b.stories.length + Number(!!h)}</summary>
    {selected && <p>One story goes to your heir. You can change it here.</p>}
    {h && <section data-testid="turn-inherited">
      <strong>{paths[h.source].name} · From {h.parent}</strong>
      <ol><li>{h.cause}</li><li>{h.parent} chose “{h.ending.label}”. {h.ending.outcome}</li>
        {h.answer && <Outcome chapter={h.answer}/>}</ol>
      {!h.answer && next('turn-heir',12)}
    </section>}
    {b.stories.map(t => <section key={t.source} data-testid={'thread-' + t.source}>
      <strong>{paths[t.source].name}</strong>
      <ol>
        <li>Age {t.age} · {t.cause}</li>
        {t.first && <Outcome chapter={t.first}/>}
        {t.last && <Outcome chapter={t.last}/>}
        {t.source === 'club' && b.hired && <li>Age {b.hired.age} · Used your reference for {b.hired.job}</li>}
      </ol>
      {t.source === 'club' && hasClubReference(b) && <p>Reference ready · Up to +12 promotion merit on your next hire</p>}
      {!t.last ? next(momentId(t),dueAt(t)!) : selected === t ?
        <small>For your heir · {paths[t.source].heirloom}</small> :
        <button type="button" onClick={() => commit(chooseBequest(state,t.source))}>Pass this story on</button>}
    </section>)}
  </details>;
}
