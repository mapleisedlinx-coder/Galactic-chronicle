import { useState } from 'react';
import type { CharacterState, JobData } from '../engine/types';
import { deriveAgeStage, deriveCharacterVisual } from '../engine/characterVisual';
import { PORTRAIT_AGE_STAGES, portraitPreviewAges, portraitPreviewStage, portraitSpeciesId } from '../engine/portraitArt';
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
  const [showFace, setShowFace] = useState(false);
  const age = preview ?? s.age;
  const species = portraitSpeciesId(s.speciesId);
  const elderFloor = species === 'droid' ? 100 : species === 'wookiee' ? 85 : 85;
  const maxAge = Math.max(elderFloor, s.age, s.lifespanMax ?? 85);
  const stagePresets = portraitPreviewAges(s.speciesId, maxAge);
  const activeStage = portraitPreviewStage(s.speciesId, deriveAgeStage(age, s.speciesId), age);
  const equipped = s.deepLife?.equippedWardrobeId ?? 'faction_default';
  const options = getDeepLifeCatalog().wardrobeStyles;
  const choice = options.find((o) => o.id === (outfit ?? equipped)) ?? options[0];
  const owned = choice.id === 'faction_default' || s.deepLife?.ownedWardrobeIds.includes(choice.id);
  const canWear = age >= 18 && s.age >= 18 && s.alive;
  const shown = s.deepLife?.showScarsOnPortrait !== false;
  const avatarInput = {
    ...playerPortrait(s, age, job),
    jobTitle: age >= 18 ? job?.title ?? (s.currentJobId ? title : undefined) : undefined,
    wardrobeStyleId: age >= 18 ? choice.id : undefined,
  };
  const hasHelmet = Boolean(deriveCharacterVisual({ ...avatarInput, showFaceInPreview: false }).helmetPortrait);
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
              {...avatarInput}
              showFaceInPreview={showFace}
              dataTestId="studio-portrait"
              size="2xl"
            />
          </div>
          <div className="sl-fields">
            <label className="sl-age">
              Age {age} · {activeStage}
              {preview != null ? ' preview' : ''}
              <input
                aria-label="Preview age"
                type="range"
                min={0}
                max={maxAge}
                value={age}
                onChange={(e) => setAge(+e.target.value)}
              />
            </label>
            <div
              className="sl-controls flex-wrap"
              role="group"
              aria-label="Life stage presets"
              data-testid="portrait-stage-presets"
            >
              {stagePresets.map((presetAge, index) => (
                <button
                  key={PORTRAIT_AGE_STAGES[index]}
                  type="button"
                  aria-pressed={activeStage === PORTRAIT_AGE_STAGES[index]}
                  data-testid={`studio-stage-${PORTRAIT_AGE_STAGES[index]}`}
                  className="min-w-[54px]"
                  onClick={() => setAge(presetAge)}
                >
                  {PORTRAIT_AGE_STAGES[index][0].toUpperCase() + PORTRAIT_AGE_STAGES[index].slice(1)}
                </button>
              ))}
            </div>
            <p>Preview your face at any life stage. The slider leaves your timeline unchanged.</p>
            <div className="sl-controls flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setAge(undefined);
                  setOutfit(undefined);
                  setShowFace(false);
                }}
              >
                Today · {s.age}
              </button>
              {hasHelmet && (
                <button
                  type="button"
                  aria-pressed={showFace}
                  data-testid="studio-helmet-toggle"
                  onClick={() => setShowFace((v) => !v)}
                >
                  {showFace ? 'Wear helmet' : 'Show face'}
                </button>
              )}
              <button
                type="button"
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
                  type="button"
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
