import React from 'react';
import { BadgeCheck } from 'lucide-react';

interface OfficialTagProps {
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export const OfficialTag: React.FC<OfficialTagProps> = ({
  size = 'xs',
  className = '',
}) => {
  const sizeClasses =
    size === 'md'
      ? 'px-2.5 py-1 text-xs gap-1.5'
      : size === 'sm'
      ? 'px-2 py-0.5 text-[11px] gap-1'
      : 'px-1.5 py-0.5 text-[10px] gap-1';

  const iconClass =
    size === 'md' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-3 h-3' : 'w-2.5 h-2.5';

  return (
    <span
      title="Official CubioWorkshop Mascot Account"
      className={`inline-flex items-center rounded-full backdrop-blur-md bg-sky-500/20 dark:bg-sky-400/20 border border-sky-400/55 text-sky-800 dark:text-sky-200 font-black tracking-wide shrink-0 ${sizeClasses} ${className}`}
    >
      <BadgeCheck className={`${iconClass} text-sky-600 dark:text-sky-300 shrink-0`} />
      <span>Official</span>
    </span>
  );
};

interface BtTagProps {
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export const BtTag: React.FC<BtTagProps> = ({
  size = 'xs',
  className = '',
}) => {
  const sizeClasses =
    size === 'md'
      ? 'px-2.5 py-0.5 text-xs'
      : size === 'sm'
      ? 'px-2 py-0.5 text-[11px]'
      : 'px-1.5 py-0.5 text-[10px]';

  return (
    <span
      title="BT"
      className={`inline-flex items-center justify-center rounded-full backdrop-blur-md bg-violet-500/20 dark:bg-violet-400/20 border border-violet-400/55 text-violet-900 dark:text-violet-200 font-black tracking-wider uppercase shrink-0 leading-none ${sizeClasses} ${className}`}
    >
      BT
    </span>
  );
};
