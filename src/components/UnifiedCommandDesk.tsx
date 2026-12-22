import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { CommandDeskViewModel } from '../engine/commandDesk';
import './unifiedHorizon.css';

interface Props {
  model: CommandDeskViewModel;
  onAction: (actionId: string) => void;
}

/**
 * Shared v7.0.0 Unified Command Desk for Career, Galaxy, Empire, and Chronicle tabs.
 * Brings all primary tabs onto the same --dp-* surface, hairline border, and 1-tap ops grammar.
 */
export const UnifiedCommandDesk: React.FC<Props> = ({ model, onAction }) => {
  return (
    <section
      className="uh-desk"
      data-testid={`command-desk-${model.domain}`}
      aria-label={`${model.domain} command desk`}
    >
      <div className="uh-desk-top">
        <div className="uh-desk-copy">
          <div className="uh-kicker">{model.kicker}</div>
          <h2 className="uh-brief-title">{model.title}</h2>
          <p className="uh-desk-sub">{model.subtitle}</p>
        </div>

        <div className="uh-kpi-strip uh-desk-kpis">
          {model.metrics.map((m) => (
            <div key={m.label}>
              <small>{m.label}</small>
              <strong
                className={`uh-num ${
                  m.tone === 'positive'
                    ? 'uh-pos'
                    : m.tone === 'negative'
                      ? 'uh-neg'
                      : m.tone === 'accent'
                        ? 'uh-warn-text'
                        : ''
                }`}
              >
                {m.value}
              </strong>
            </div>
          ))}
        </div>
      </div>

      <div className="uh-desk-actions">
        {model.actions.map((act) => (
          <button
            key={act.id}
            type="button"
            data-testid={`desk-action-${act.id.split(':')[0]}`}
            disabled={act.disabled}
            className={`uh-desk-btn ${act.primary ? 'uh-desk-btn-primary' : ''}`}
            onClick={() => onAction(act.id)}
          >
            <span>
              <strong>{act.label}</strong>
              <small>{act.detail}</small>
            </span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
};
