import { useMemo } from 'react';
import { syncDynastyFamilyTree } from '../engine/sagaExpansionEngine';
import type { CharacterState, GameCatalog } from '../engine/types';
import { CharacterAvatar } from './CharacterAvatar';
import { DynastyFamilyTreeSvg } from './DynastyFamilyTreeSvg';

export function FamilyAlbum({
  state: s,
  catalog,
  onVisit,
  onTravel,
  onCommitState,
}: {
  state: CharacterState;
  catalog: GameCatalog;
  onVisit: (id: string) => void;
  onTravel?: (planetId: string) => void;
  onCommitState?: (next: CharacterState, notice?: string) => void;
}) {
  const nodes = useMemo(
    () => syncDynastyFamilyTree(s, catalog).sagaExpansion?.dynastyTreeNodes ?? [],
    [s, catalog],
  );
  const family = s.relationships.filter((r) =>
    /parent|guardian|mother|father|sibling|brother|sister|family ally|family rival/i.test(r.role),
  );
  const dynastyName = s.dynastyName || s.name.split(' ').at(-1) || s.name;

  return (
    <section className="space-y-4" data-testid="family-album" aria-label="Dynasty Tree and Family">
      <DynastyFamilyTreeSvg
        state={s}
        catalog={catalog}
        nodes={nodes}
        dynastyName={dynastyName}
        canonDivergences={s.canonDivergences ?? []}
        bloodFeudRivals={(s.shadowRivals?.rivals ?? []).filter((r) =>
          Boolean(r.bloodFeudGeneration),
        )}
        onVisit={onVisit}
        onTravel={onTravel}
        onCommitState={onCommitState}
      />

      {family.length > 0 && (
        <div className="space-y-2 border-t border-white/[0.08] pt-3">
          <div className="text-xs font-semibold text-[#94A3B8]">
            Immediate kin &amp; inherited family ties
          </div>
          <div className="sl-kin">
            {family.map((r) => (
              <button key={r.id} type="button" onClick={() => onVisit(r.id)}>
                <CharacterAvatar
                  name={r.name}
                  speciesId={r.speciesId || r.species}
                  age={r.age ?? 35}
                  gender={r.gender}
                  factionId=""
                  alive={r.alive}
                  size="sm"
                />
                <span className="flex flex-col text-left leading-tight min-w-0">
                  <span className="font-semibold text-white truncate">{r.name}</span>
                  <small className="text-[11px] text-[#94A3B8] truncate">
                    {r.relationTitle || r.role}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
