import React from 'react';

type CardVariant = 'elevated' | 'elevated-ai' | 'interactive';

interface CardProps extends React.HTMLAttributes<HTMLElement> {
  variant?: CardVariant;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  elevated: 'rounded-lg bg-surface-card border border-outline p-6',
  'elevated-ai':
    'rounded-lg bg-gradient-to-r from-surface-card via-surface-card to-primary-container border border-outline-purple p-6 shadow-[0_0_32px_rgba(115,46,228,0.22)]',
  interactive:
    'rounded-md bg-surface-card border border-outline p-5 hover:border-outline-purple hover:bg-surface-elevated transition-colors duration-state-change',
};

export const Card: React.FC<CardProps> = ({
  variant = 'elevated',
  className = '',
  children,
  ...rest
}) => {
  return (
    <article
      data-component-type="card"
      data-component-variant={variant}
      className={`${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </article>
  );
};
