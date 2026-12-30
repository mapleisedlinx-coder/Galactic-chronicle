import { CharacterAvatar } from '../CharacterAvatar';
import { FactionCrestSvg } from '../FactionAndRankSvg';
import { formatGalacticYear } from '../../engine/enginePrimitives';
import { factionArt } from '../../engine/starlanes';
import type { useTitleScreen } from './useTitleScreen';

export function CreatorPass({panel}: {panel: ReturnType<typeof useTitleScreen>}) {
  const { selectedEra, selectedOrigin, selectedSpecies, selectedFaction, factionId, speciesId, gender,
    homeworld, forceMode, name, sandboxRules, clampedStartYear, setViewMode, viewMode } = panel;
  const age = sandboxRules.startingAge ?? 0;
  return (
    <aside className="sb-pass" data-testid="creator-pass" aria-label="Character preview">
      <div className="sb-pass-art">
        <img src={factionArt(factionId,selectedEra.id)} alt="" />
        <FactionCrestSvg factionId={factionId} size={48} framed={false}/>
        <b>{formatGalacticYear(clampedStartYear)}</b>
      </div>
      <div className="sb-citizen">
        <CharacterAvatar name={name || 'Citizen'} gender={gender} speciesId={speciesId} droidChassis={speciesId==='droid'&&selectedEra.id==='clone_wars'&&factionId==='cis_separatists'?'battle':undefined}
          factionId={factionId} age={age} eraId={selectedEra.id}
          forceSensitive={forceMode==='yes'} forceAlignment={0} forceLevel={forceMode==='yes'?35:0} size="lg"/>
        <div>
          <h2>{name.trim() || 'New citizen'}</h2>
          <span>{selectedSpecies?.name} · Age {age}</span>
          <strong>{selectedFaction?.name ?? 'Independent'}</strong>
        </div>
      </div>
      <dl>
        <dt>Era</dt><dd>{selectedEra.name}</dd>
        <dt>Home</dt><dd>{homeworld}</dd>
        <dt>Origin</dt><dd>{selectedOrigin?.name ?? 'Undecided'}</dd>
      </dl>
      <nav aria-label="Review choices">
        {viewMode !== 'step1' && <button type="button" onClick={()=>setViewMode('step1')}>Edit era &amp; allegiance</button>}
        {viewMode !== 'step2' && <button type="button" onClick={()=>setViewMode('step2')}>Edit identity</button>}
      </nav>
    </aside>
  );
}
