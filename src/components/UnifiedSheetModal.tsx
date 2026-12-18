import React, { useEffect } from 'react';

interface SheetGrabHandleProps {
  className?: string;
}

/**
 * Mobile bottom-sheet grab pill strip. Hidden on sm+ where dialogs present as centered cards.
 */
export const SheetGrabHandle: React.FC<SheetGrabHandleProps> = ({
  className = 'bg-[#0F1622]',
}) => (
  <div className={`sm:hidden pt-2.5 pb-1 flex justify-center shrink-0 ${className}`}>
    <div className="datapad-sheet-handle" aria-hidden="true" />
  </div>
);

interface UnifiedSheetModalProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  testId?: string;
  maxWidthClass?: string;
  disableBackdropClose?: boolean;
  zIndexClass?: string;
  handleBgClass?: string;
  cardClassName?: string;
  breadcrumbBar?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared mobile-first bottom slide-up sheet (and centered desktop modal) for Datapad consoles.
 */
export const UnifiedSheetModal: React.FC<UnifiedSheetModalProps> = ({
  open,
  onClose,
  ariaLabel,
  testId,
  maxWidthClass = 'max-w-3xl',
  disableBackdropClose = false,
  zIndexClass = 'z-50',
  handleBgClass = 'bg-[#0F1622]',
  cardClassName = 'border border-[#243449] bg-[#0B111A] text-white',
  breadcrumbBar,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableBackdropClose) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, disableBackdropClose, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      data-testid={testId}
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center bg-[#04070C]/88 backdrop-blur-sm p-0 sm:p-4`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableBackdropClose) {
          onClose();
        }
      }}
    >
      <div
        className={`datapad-sheet-card w-full ${maxWidthClass} flex flex-col overflow-hidden shadow-2xl pb-safe-bottom ${cardClassName}`}
      >
        <SheetGrabHandle className={handleBgClass} />
        {breadcrumbBar}
        {children}
      </div>
    </div>
  );
};
