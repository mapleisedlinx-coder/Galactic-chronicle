import { useEffect, useState } from 'react';
import {
  DIFFICULTY_OPTIONS, difficultyChangeBlock, getLifeDifficulty, type LifeDifficulty,
} from '../engine/difficulty';
import type { CharacterState } from '../engine/types';

export function difficultyLabel(value: LifeDifficulty) {
  return DIFFICULTY_OPTIONS.find(option => option.id === value)?.label ?? 'Standard';
}

/** Shared, mobile-friendly selector for prospective life rules. */
export function DifficultyControl({ value, onChange, testId, disabled = false }: {
  value: LifeDifficulty;
  onChange: (value: LifeDifficulty) => void;
  testId: string;
  disabled?: boolean;
}) {
  const selected = DIFFICULTY_OPTIONS.find(option => option.id === value)
    ?? DIFFICULTY_OPTIONS.find(option => option.id === 'standard');
  return (
    <div className="space-y-1.5 min-w-0">
      <label className="block min-w-0 text-xs font-semibold text-[#CBD5E1]">
        Life difficulty
        <select
          data-testid={testId}
          aria-describedby={`${testId}-description`}
          value={value}
          disabled={disabled}
          onChange={e => {
            const option = DIFFICULTY_OPTIONS.find(item => item.id === e.target.value);
            if (option) onChange(option.id);
          }}
          className="block w-full mt-1 min-h-[44px] rounded-lg border border-white/15 bg-[#090B0E] px-3 text-sm text-white disabled:opacity-60"
        >
          {DIFFICULTY_OPTIONS.map(option => (
            <option key={option.id} value={option.id}>{option.label}</option>
          ))}
        </select>
      </label>
      <p id={`${testId}-description`} data-testid={`${testId}-description`} className="text-xs text-[#CBD5E1] leading-relaxed">
        {selected?.description}
      </p>
    </div>
  );
}

/** Editing a draft cannot change the life until the player explicitly applies it. */
export function ChangeDifficultyPanel({ state, onApply }: {
  state: CharacterState;
  onApply: (value: LifeDifficulty) => void;
}) {
  const current = getLifeDifficulty(state);
  const [draft, setDraft] = useState<LifeDifficulty>(current);
  useEffect(() => setDraft(current), [state.id, current]);
  const blocked = difficultyChangeBlock(state);
  return (
    <div className="p-3.5 space-y-3">
      <p className="text-xs text-[#CBD5E1] leading-relaxed">
        Current difficulty: <strong data-testid="current-life-difficulty" aria-live="polite">{difficultyLabel(current)}</strong>.
        {' '}Changes affect future years and actions in this life only. Your past, assets,
        relationships, and rank are not rewritten.
      </p>
      <DifficultyControl value={draft} onChange={setDraft} disabled={!!blocked} testId="current-difficulty-select" />
      {blocked ? (
        <p data-testid="difficulty-change-block" className="text-xs leading-relaxed text-[#F4D18C]">{blocked}</p>
      ) : (
        <button
          type="button"
          data-testid="apply-life-difficulty"
          disabled={draft === current}
          onClick={() => onApply(draft)}
          className="w-full min-h-[44px] rounded-md border border-[#D98A2B]/50 bg-[#D98A2B]/15 text-sm font-semibold text-[#F4D18C] disabled:opacity-50"
        >{draft === current ? 'No changes to apply' : `Apply ${difficultyLabel(draft)} to this life`}</button>
      )}
    </div>
  );
}
