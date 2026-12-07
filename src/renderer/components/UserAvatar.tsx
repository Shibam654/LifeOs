import React from 'react';

interface UserAvatarProps {
  name: string;
  sizeClass?: string;
  borderClass?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  sizeClass = 'w-8 h-8',
  borderClass = 'border border-outline-purple',
}) => {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      aria-label={name}
      className={`${sizeClass} ${borderClass} rounded-full shrink-0 bg-gradient-to-br from-primary-container via-surface-elevated to-primary flex items-center justify-center shadow-[0_0_16px_rgba(115,46,228,0.35)]`}
    >
      <span className="font-headline text-label-md text-on-primary-container select-none">
        {initials || 'CM'}
      </span>
    </div>
  );
};
