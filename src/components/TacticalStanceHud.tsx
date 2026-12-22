import React from 'react';
import { STANCE_META, type EnemyTellProfile } from '../engine/tacticalStance';
import './unifiedHorizon.css';

interface Props {
  tell: EnemyTellProfile;
  momentum?: number;
  maxMomentum?: number;
  compact?: boolean;
}

/**
 * Shared v7.0.0 Stance Triangle & Telegraphed Enemy Tell HUD
 * Used in Force Duel Arena, Military Tactical Rounds, and Rival Showdowns.
 * Uses non-color symbols (▲ Press · ■ Guard · ◆ Counter) for instant readability.
 */
export const TacticalStanceHud: React.FC<Props> = ({
  tell,
  momentum,
  maxMomentum = 100,
  compact = false,
}) => {
  const recommended = STANCE_META[tell.counterStance];
  return (
    <section
      className="uh-stance-hud"
      data-testid="tactical-stance-hud"
      aria-label="Telegraphed enemy stance"
    >
      <div className="uh-stance-hud-head">
        <div className="uh-stance-tell">
          <span className="uh-stance-symbol" aria-hidden="true">
            {tell.symbol}
          </span>
          <div>
            <div className="uh-stance-label">{tell.label}</div>
            <p className="uh-stance-text">{tell.tellText}</p>
          </div>
        </div>
        <div className="uh-stance-counter" data-testid="stance-counter-cue">
          <small>Recommended response</small>
          <strong>
            {recommended.symbol} {recommended.label}
          </strong>
        </div>
      </div>

      {!compact && (
        <div className="uh-stance-legend">
          <span>▲ Press breaks ◆ Counter</span>
          <span aria-hidden="true">·</span>
          <span>■ Guard stops ▲ Press</span>
          <span aria-hidden="true">·</span>
          <span>◆ Counter pierces ■ Guard</span>
          {typeof momentum === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="uh-num">
                Momentum {Math.min(maxMomentum, Math.round(momentum))}/{maxMomentum}
              </span>
            </>
          )}
        </div>
      )}
    </section>
  );
};
