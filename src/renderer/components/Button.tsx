import React from 'react';

type ButtonVariant = 'primary' | 'primary-cta' | 'icon' | 'icon-fab' | 'with-icon' | 'secondary';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-primary text-on-primary shadow-[0_0_20px_rgba(115,46,228,0.4)] hover:bg-primary-bright hover:text-on-primary-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-bright transition-colors duration-state-change ease-state-change disabled:opacity-50 disabled:pointer-events-none',
  'primary-cta':
    'w-full inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-inverse-surface text-inverse-on-surface hover:opacity-90 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-bright transition-[opacity,transform] duration-state-change ease-state-change disabled:opacity-50',
  icon:
    'relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-outline text-on-surface hover:bg-surface-elevated hover:border-outline-purple focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-bright transition-colors duration-state-change ease-state-change',
  'icon-fab':
    'inline-flex items-center justify-center w-11 h-11 rounded-full bg-primary text-on-primary shadow-[0_0_24px_rgba(115,46,228,0.55)] hover:bg-primary-bright hover:text-on-primary-bright hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-bright transition-[colors,transform] duration-state-change ease-state-change',
  'with-icon':
    'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-surface-card border border-outline text-on-surface hover:bg-surface-elevated hover:border-outline-purple transition-colors duration-state-change disabled:opacity-50',
  secondary:
    'inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full bg-surface-elevated border border-outline text-on-surface-muted hover:text-on-surface hover:border-outline-purple transition-colors duration-state-change disabled:opacity-50',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  className = '',
  type = 'button',
  children,
  ...rest
}) => {
  return (
    <button
      type={type}
      data-component-type="button"
      data-component-variant={variant}
      className={`${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
