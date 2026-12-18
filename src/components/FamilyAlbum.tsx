import React, { useMemo, useState } from 'react';
import { syncDynastyFamilyTree } from '../engine/sagaExpansionEngine';
import type { CharacterState, GameCatalog } from '../engine/types';
import { CharacterAvatar } from './CharacterAvatar';
import { DynastyFamilyTreeSvg } from './DynastyFamilyTreeSvg';

export function FamilyAlbum({
  state: s,
  catalog,
  onVisit,
}: {
  state: CharacterState;
  catalog: GameCatalog;
  onVisit: (id: string) => void;
}) {
  const [open, show] = useState(false);
  const nodes = useMemo(
    () => (open ? (syncDynastyFamilyTree(s, catalog).sagaExpansion?.dynastyTreeNodes ?? []) : []),
    [open, s, catalog],
  );
  const family = s.relationships.filter((r) =>
    /parent|guardian|mother|father|sibling|brother|sister/i.test(r.role),
  );
  return (
    <details
      className="sl-album"
      data-testid="family-album"
      onToggle={(e) => show(e.currentTarget.open)}
    >
      <summary>
        Family tree <span>Generation {s.generation ?? 1}</span>
      </summary>
      {open && (
        <div>
          {family.length > 0 && (
            <>
              <small>Parents, guardians &amp; siblings</small>
              <div className="sl-kin">
                {family.map((r) => (
                  <button key={r.id} onClick={() => onVisit(r.id)}>
                    <CharacterAvatar
                      name={r.name}
                      speciesId={r.speciesId || r.species}
                      age={r.age ?? 35}
                      gender={r.gender}
                      factionId=""
                      alive={r.alive}
                      size="sm"
                    />
                    <span>
                      {r.name}
                      <small>{r.relationTitle || r.role}</small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          <DynastyFamilyTreeSvg
            state={s}
            nodes={nodes}
            dynastyName={s.dynastyName || s.name.split(' ').at(-1) || s.name}
            onVisit={onVisit}
          />
        </div>
      )}
    </details>
  );
}
