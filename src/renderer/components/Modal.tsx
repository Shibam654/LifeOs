import React, { useEffect } from 'react';
import { AppIcon } from './AppIcon';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full ${maxWidthClass} rounded-lg bg-surface-card border border-outline-purple shadow-[0_0_40px_rgba(115,46,228,0.28)] p-6 flex flex-col gap-5`}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-outline">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
            {subtitle && (
              <p className="font-body text-body-sm text-on-surface-muted mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-elevated border border-outline text-on-surface-muted hover:text-on-surface hover:border-outline-purple transition-colors duration-state-change"
          >
            <AppIcon name="close" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
