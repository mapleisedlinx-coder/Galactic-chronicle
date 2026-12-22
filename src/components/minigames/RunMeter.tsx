import React from 'react';

interface Props {
  label: string;
  value: number;
  max: number;
  cue: string;
  alert?: boolean;
  symbol?: string;
  phaseLabel?: string;
}

export function RunMeter({ label, value, max, cue, alert = false, symbol, phaseLabel }: Props) {
  const clamped = Math.min(max, Math.max(value, 0));
  return (
    <div className="gc-meter" data-alert={alert}>
      <strong>
        {symbol ? `${symbol} ` : ''}{label} {Math.round(value)} / {max}
        {phaseLabel ? ` · ${phaseLabel}` : ''}
      </strong>
      <span>{cue}</span>
      <div role="meter" aria-label={label} aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={max}>
        <i style={{ width: (100 * clamped / Math.max(max, 1)) + '%' }} />
      </div>
    </div>
  );
}
