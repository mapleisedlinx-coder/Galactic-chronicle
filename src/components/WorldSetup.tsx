import React, { useState } from 'react';
import { Shuffle } from 'lucide-react';
import type { CreateCharacterOptions, GameCatalog, SandboxRulesConfig } from '../engine/types';
import { careers, challengeOptions } from '../engine/livingWorld';

export function WorldSetup({
  rules,
  set,
}: {
  rules: SandboxRulesConfig;
  set: (r: SandboxRulesConfig) => void;
}) {
  const change = (patch: Partial<SandboxRulesConfig>) => set({ ...rules, ...patch });
  function field<T extends string | number>(
    title: string,
    value: T,
    choices: readonly (readonly [T, string])[],
    apply: (t: T) => void,
  ) {
    return (
      <label className="block min-w-0 text-xs text-slate-300">
        {title}
        <select
          className="block w-full mt-1 min-h-11 rounded-lg border border-white/15 bg-[#0a111c] px-2 text-white"
          value={value}
          onChange={(e) => {
            const item = choices.find(([id]) => String(id) === e.target.value);
            if (item) apply(item[0]);
          }}
        >
          {choices.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {field(
          'Starting age',
          rules.startingAge ?? 0,
          [0, 4, 8, 13, 16, 18, 21, 25, 30].map((n) => [n, 'Age ' + n]),
          (n) => change({ startingAge: n, profession: n < 17 ? -1 : rules.profession }),
        )}
        {field(
          'Economy',
          rules.difficulty ?? 'standard',
          [
            ['casual', 'Casual'],
            ['standard', 'Standard'],
            ['survival', 'Survival'],
          ] as const,
          (n) => change({ difficulty: n }),
        )}
        {field(
          'History',
          rules.history ?? 'adaptive',
          [
            ['fixed', 'Historical borders'],
            ['adaptive', 'Adaptive'],
            ['free', 'Unscripted'],
          ] as const,
          (n) => change({ history: n }),
        )}
        {field(
          'Market instability',
          rules.instability ?? 1,
          [
            [0, 'Stable'],
            [1, 'Normal'],
            [3, 'Volatile'],
          ],
          (n) => change({ instability: n }),
        )}
        {field(
          'Random encounters',
          rules.frequency ?? 1,
          [
            [0, 'Off'],
            [0.5, 'Occasional'],
            [1, 'Standard'],
            [2, 'Frequent'],
          ],
          (n) => change({ frequency: n }),
        )}
        {!rules.noAgeLimit &&
          field(
            'Lifespan limit',
            rules.lifespan ?? 0,
            [
              [0, 'Species default'],
              [50, '50 years'],
              [90, '90 years'],
              [150, '150 years'],
              [500, '500 years'],
            ],
            (n) => change({ lifespan: n }),
          )}
        {field(
          'Force potential',
          rules.forcePotential ?? 0,
          [
            [0, 'Inherited'],
            [60, '60'],
            [80, '80'],
            [100, '100'],
          ],
          (n) => change({ forcePotential: n }),
        )}
        {(rules.startingAge ?? 0) >= 17 &&
          field(
            'Vocation',
            rules.profession ?? -1,
            [[-1, 'None'], ...careers.map(([v], i) => [i, v] as const)],
            (n) => change({ profession: n }),
          )}
        {(rules.profession ?? -1) >= 0 &&
          field(
            'Starting rank',
            rules.vocationRank ?? 0,
            [
              [0, 'Newcomer'],
              [1, 'Professional'],
              [2, 'Master'],
            ],
            (n) => change({ vocationRank: n }),
          )}
      </div>
      <p className="text-[11px] text-slate-400 leading-relaxed">
        Vocations unlock at 17. Historical borders prevent new referendums and simulated collapses.
        Unscripted history allows governments to fall during crises. Story milestones still occur.
      </p>
      <label className="flex gap-2 items-center text-xs min-h-10">
        <input
          type="checkbox"
          checked={!!rules.unlimitedActions}
          onChange={(e) => change({ unlimitedActions: e.target.checked })}
        />
        Unlimited actions between birthdays
      </label>
      {!rules.ironman && (
        <label className="flex gap-2 items-center text-xs min-h-10">
          <input
            type="checkbox"
            checked={!!rules.extraLives}
            onChange={(e) => change({ extraLives: e.target.checked })}
          />
          Disable permadeath · recovery costs 20% of credits
        </label>
      )}
    </>
  );
}
export function ChallengeStart({
  catalog,
  start,
  hasSave,
}: {
  catalog: GameCatalog;
  start: (o: CreateCharacterOptions) => void;
  hasSave: boolean;
}) {
  const [code, setCode] = useState('GC4-4217');
  const [confirm, setConfirm] = useState(false);
  const opts = challengeOptions(code, catalog);
  return (
    <details className="rounded-lg bg-[#0c1825] border border-[#476683] text-left text-xs text-slate-200 px-3">
      <summary className="cursor-pointer py-3.5 text-sky-200 text-sm font-semibold">
        Challenge a friend · ten years
      </summary>
      <div className="pb-3 space-y-2">
        <p>
          Share the same start code. Play ten years from age 18, then compare points in Living Galaxy →
          Legacy. Each game runs offline.
        </p>
        <div className="flex gap-2">
          <input
            aria-label="Challenge code"
            className="rounded-md bg-black/40 border border-white/20 min-w-0 flex-1 p-2 font-mono"
            value={code}
            onChange={(e) => {
              setConfirm(false);
              setCode(e.target.value);
            }}
          />
          <button
            type="button"
            className="p-3"
            aria-label="New random challenge"
            onClick={() => {
              setConfirm(false);
              setCode('GC4-' + Math.floor(Math.random() * 1000000));
            }}
          >
            <Shuffle size={17} />
          </button>
        </div>
        <p>
          {opts
            ? `Sol Vale · ${catalog.eras.find((e) => e.id === opts.eraId)?.name} · 12,000 cr`
            : 'Use GC4 followed by a hyphen and one to six digits.'}
        </p>
        <button
          type="button"
          data-testid="world-challenge"
          disabled={!opts}
          onClick={() => {
            if (!opts) return;
            if (hasSave && !confirm) setConfirm(true);
            else start(opts);
          }}
          className="min-h-11 px-3 w-full rounded-md bg-sky-300 text-slate-950 font-bold disabled:opacity-40"
        >
          {confirm ? 'Replace active save and begin' : 'Begin challenge'}
        </button>
      </div>
    </details>
  );
}
