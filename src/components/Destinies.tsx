import { useContext, useState, useRef, useEffect } from 'react';
import {
  ArrowUpRight,
  Award,
  Check,
  Crosshair,
  Globe,
  HeartHandshake,
  Lock,
  Pin,
  Plane,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import {
  paths,
  perks,
  hasDestiny,
  journey,
  pursue,
  titles,
  complete,
  type Destiny,
} from '../engine/destinies';
import type { CharacterState as Life } from '../engine/types';
import type { ExpansionCommitFn } from './ExpansionPanels';
import { DirectoryContext } from './wayfinding';
import { playDatapadTone } from '../engine/sound';
const symbols = {
  wing: Plane,
  guard: Shield,
  seeker: Sparkles,
  hunter: Crosshair,
  maker: HeartHandshake,
  ranger: Globe,
};
const names = {
  wing: 'Pilot',
  guard: 'Military',
  seeker: 'The Force',
  hunter: 'Bounties',
  maker: 'Community',
  ranger: 'Explorer',
};
export function Destinies({ state: s, commit }: { state: Life; commit: ExpansionCommitFn }) {
  const [open, set] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const pin = s.destinies?.pin;
  const eligible = paths.find(
    (id) =>
      complete(s, id) && !s.destinies?.awards.includes(id) && (id !== 'seeker' || s.forceSensitive),
  );
  const [selected, select] = useState<Destiny>('wing');
  const directory = useContext(DirectoryContext);
  const awards = s.destinies?.awards ?? [];
  const legacyAwards = s.destinies?.legacyAwards ?? [];
  const done = awards.includes(selected);
  const activePerk = hasDestiny(s, selected);
  const locked = selected === 'seeker' && !s.forceSensitive;
  const next = pin && journey(s, pin).find((t) => !t.done);
  useEffect(() => {
    if (!open) return;
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, [open]);
  return (
    <>
      <button
        data-testid="destinies" data-wf-launch="destinies"
        className="gc-destiny"
        onClick={() => {
          select(eligible ?? pin ?? 'wing');
          set(true);
          playDatapadTone('nav');
        }}
      >
        {eligible ? <Award size={21} /> : <Sparkles size={19} />}
        <span>
          <b>{eligible ? 'Claim a title' : pin ? titles[pin] : 'Choose your destiny'}</b>
          <small>
            {eligible
              ? titles[eligible] + ' · ' + perks[eligible].short
              : pin && awards.includes(pin)
                ? 'Active · ' + perks[pin].short
                : next
                  ? next.label
                  : '6 paths · Perks & titles'}
          </small>
        </span>
      </button>
      {open && (
        <dialog
          className="gc-paths"
          data-testid="destiny-panel"
          ref={dialog}
          aria-label="Choose your destiny"
          onKeyDown={(e) => e.stopPropagation()}
          onTouchStart={(e) => e.stopPropagation()}
          onCancel={(e) => {
            e.preventDefault();
            set(false);
          }}
        >
          <header>
            <button
              aria-label="Close destinies"
              data-testid="destiny-close"
              onClick={() => set(false)}
            >
              <X size={19} />
            </button>
            <small>
              {s.name} · {awards.length} / 6 titles
              {legacyAwards.length > 0 ? ` · ${legacyAwards.length} ancestral` : ''}
            </small>
            <h2>Choose your destiny</h2>
            <p>Each title pays 500 cr, unlocks a permanent passive perk, and echoes to your heir.</p>
          </header>
          <div className="gc-path-list">
            {paths.map((id) => {
              const Icon = symbols[id],
                won = awards.includes(id),
                inherited = !won && legacyAwards.includes(id);
              return (
                <button
                  key={id}
                  data-testid={'destiny-' + id}
                  aria-pressed={selected === id}
                  onClick={() => {
                    select(id);
                    playDatapadTone('tap');
                  }}
                >
                  <Icon size={19} />
                  <strong>{names[id]}</strong>
                  <span>
                    {won
                      ? '✓ Earned'
                      : inherited
                        ? '✦ Legacy'
                        : journey(s, id).filter((t) => t.done).length + ' / 3'}
                  </span>
                </button>
              );
            })}
          </div>
          <h3>{titles[selected]}</h3>
          <p className="gc-perk-line" data-testid="destiny-perk-detail">
            <strong>{activePerk ? 'Active perk · ' : 'Unlockable perk · '}</strong>
            {perks[selected].detail}
          </p>
          {locked ? (
            <p>Requires a Force-sensitive character.</p>
          ) : (
            <>
              {journey(s, selected).map((t) => {
                const d = directory.find((item) => item.id === 'jump-' + t.route);
                const shortcut =
                  selected === 'guard' &&
                  (t.route === 'service' || (t.route === 'role' && !s.currentJobId)) &&
                  (d?.locked || !s.currentJobId)
                    ? directory.find((item) => item.id === 'jump-jobs')
                    : d;
                const safe = done || t.done;
                return (
                  <button
                    key={t.label}
                    data-testid={'destiny-go-' + t.route}
                    className="gc-go"
                    disabled={!shortcut || !!shortcut.locked || safe}
                    onClick={() => {
                      set(false);
                      playDatapadTone('nav');
                      shortcut?.action();
                    }}
                  >
                    {safe ? (
                      <Check size={19} />
                    ) : shortcut?.locked ? (
                      <Lock size={16} />
                    ) : (
                      <ArrowUpRight size={19} />
                    )}
                    <span>
                      {t.label}
                      <small>
                        {safe
                          ? 'Completed'
                          : (shortcut?.locked ?? 'Open ' + (shortcut?.label ?? 'directory'))}
                      </small>
                    </span>
                    <b>
                      {safe ? t.goal : t.value} / {t.goal}
                    </b>
                  </button>
                );
              })}
              {!done && complete(s, selected) ? (
                <button
                  className="gc-claim"
                  data-testid="destiny-claim"
                  onClick={() => {
                    commit(
                      pursue(s, selected, true),
                      titles[selected] + ' · +500 cr · ' + perks[selected].short,
                      'victory',
                    );
                  }}
                >
                  <Award size={18} />
                  Claim title, perk &amp; 500 cr
                </button>
              ) : (
                <button
                  className="gc-claim"
                  data-testid="destiny-pin"
                  onClick={() => {
                    commit(
                      pursue(s, selected),
                      pin === selected
                        ? 'Removed from Today'
                        : titles[selected] + ' · Pinned to Today',
                      'confirm',
                    );
                    set(false);
                  }}
                >
                  <Pin size={16} />
                  {pin === selected
                    ? 'Unpin from Today'
                    : done
                      ? 'Display title on Today'
                      : 'Track on Today'}
                </button>
              )}
            </>
          )}
        </dialog>
      )}
    </>
  );
}
