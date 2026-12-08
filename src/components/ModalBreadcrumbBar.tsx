import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { playDatapadTone } from '../engine/sound';

interface ModalBreadcrumbBarProps {
  trail: string[];
  canGoBack: boolean;
  onBack: () => void;
  backLabel?: string;
  className?: string;
  testId?: string;
}

export const ModalBreadcrumbBar: React.FC<ModalBreadcrumbBarProps> = ({
  trail,
  canGoBack,
  onBack,
  backLabel = 'Back',
  className = '',
  testId = 'modal-breadcrumb-bar',
}) => {
  if (!canGoBack && trail.length <= 1) return null;

  return (
    <div
      data-testid={testId}
      className={`shrink-0 border-b border-[#1C2736] bg-[#0B121D] px-3 sm:px-5 py-1 flex items-center justify-between gap-2 min-h-[44px] ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {canGoBack && (
          <button
            type="button"
            data-testid="modal-nav-back-btn"
            onClick={() => {
              playDatapadTone('nav');
              onBack();
            }}
            className="min-h-[44px] px-3 rounded-lg border border-[#243449] bg-[#101926] hover:border-[#E0A43E] text-xs font-semibold text-[#E2E8F0] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#E0A43E]" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        )}

        <nav
          aria-label="Navigation trail"
          className="flex items-center gap-1 text-[11px] font-mono-tabular text-[#8FA0B5] min-w-0 overflow-hidden"
        >
          {trail.map((crumb, idx) => {
            const isLast = idx === trail.length - 1;
            return (
              <React.Fragment key={`${crumb}-${idx}`}>
                {idx > 0 && (
                  <ChevronRight className="w-3 h-3 text-[#475569] shrink-0" aria-hidden="true" />
                )}
                <span
                  className={
                    isLast
                      ? 'text-[#E0A43E] font-semibold truncate'
                      : 'text-[#8FA0B5] truncate max-w-[110px]'
                  }
                >
                  {crumb}
                </span>
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
