import { useState } from 'react';
import type { CharacterState, JobData } from '../engine/types';
import { deriveAgeStage } from '../engine/characterVisual';
import {
  getDeepLifeCatalog,
  selectOrBuyWardrobeStyle,
  togglePortraitScarsVisibility,
} from '../engine/deepLifeEngine';
import { playerPortrait, visibleScars } from '../engine/starlight';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { CharacterAvatar } from './CharacterAvatar';

export function PortraitStudio({
  state: s,
  commit,
  title,
  job,
}: {
  state: CharacterState;
  commit: ExpansionCommitFn;
  title: string;
  job?: JobData;
}) {
  const [open, setOpen] = useState(false);
  const [preview, setAge] = useState<number>();
  const [outfit, setOutfit] = useState<string>();
  const age = preview ?? s.age;
  const equipped = s.deepLife?.equippedWardrobeId ?? 'faction_default';
  const options = getDeepLifeCatalog().wardrobeStyles;
  const choice = options.find((o) => o.id === (outfit ?? equipped)) ?? options[0];
  const owned = choice.id === 'faction_default' || s.deepLife?.ownedWardrobeIds.includes(choice.id);
  const canWear = age >= 18 && s.age >= 18 && s.alive;
  const shown = s.deepLife?.showScarsOnPortrait !== false;
  return (
    <details
      data-testid="portrait-studio"
      className="sl-studio"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        Portrait studio <span>Age &amp; wardrobe</span>
      </summary>
      {open && (
        <>
          <div className="sl-photo">
            <CharacterAvatar
              {...playerPortrait(s, age, job)}
              jobTitle={age >= 18 ? job?.title ?? (s.currentJobId ? title : undefined) : undefined}
              wardrobeStyleId={age >= 18 ? choice.id : undefined}
              dataTestId="studio-portrait"
              size="2xl"
            />
          </div>
          <div className="sl-fields">
            <label className="sl-age">
              Age {age} · {deriveAgeStage(age,s.speciesId)}
              {preview != null ? ' preview' : ''}
              <input
                aria-label="Preview age"
                type="range"
                min={0}
                max={Math.max(85, s.age, s.lifespanMax ?? 85)}
                value={age}
                onChange={(e) => setAge(+e.target.value)}
              />
            </label>
            <p>Preview your face at any age. The slider leaves your timeline unchanged.</p>
            <div className="sl-controls">
              <button
                onClick={() => {
                  setAge(undefined);
                  setOutfit(undefined);
                }}
              >
                Today · {s.age}
              </button>
              <button
                aria-pressed={shown}
                disabled={!s.alive}
                onClick={() =>
                  commit(
                    togglePortraitScarsVisibility(s),
                    shown ? 'Scars hidden.' : 'Scars visible.',
                    'nav',
                  )
                }
              >
                {shown ? 'Hide' : 'Show'} scars ({visibleScars(s, age)})
              </button>
            </div>
            {age >= 18 && (
              <>
                <select
                  aria-label="Preview outfit"
                  value={choice.id}
                  onChange={(e) => setOutfit(e.target.value)}
                >
                  {options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <p>{choice.description}</p>
                <button
                  className="sl-equip"
                  disabled={
                    !canWear || choice.id === equipped || (!owned && s.credits < choice.cost)
                  }
                  onClick={() => {
                    const result = selectOrBuyWardrobeStyle(s, choice.id);
                    if (result.ok) commit(result.state, result.message, 'confirm');
                  }}
                >
                  {!canWear
                    ? 'Preview only'
                    : choice.id === equipped
                      ? 'Wearing now'
                      : owned
                        ? 'Equip outfit'
                        : 'Buy & equip · ' + choice.cost.toLocaleString() + ' cr'}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </details>
  );
}
