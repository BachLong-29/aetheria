import type { ReactNode } from 'react';

import { Icon } from '@/components/common/Icon';
import { cn } from '@/libs/utils';

interface Props {
  expanded: boolean;
  onClick: () => void;
  /** Label for what the next tap does — "Show more", "Show less". */
  children: ReactNode;
  className?: string;
}

/** The one show more / show less control: the arrow points where the content will go. */
export function ShowMoreButton({ expanded, onClick, children, className }: Props) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={cn(button, className)}
    >
      {children}
      <Icon
        icon="ArrowRight"
        className={cn('shrink-0 text-[14px]', expanded ? '-rotate-90' : 'rotate-90')}
      />
    </button>
  );
}

const button = cn(
  'flex w-full shrink-0 items-center justify-center gap-2 py-2 cursor-pointer',
  'rounded-[var(--r-md)] border border-dashed border-[var(--gold)]',
  'bg-[oklch(0.74_0.17_85_/_0.1)] text-[11px] font-bold uppercase tracking-[0.12em]',
  '[font-family:var(--f-title)] text-[var(--gold)] transition-colors',
  'hover:bg-[oklch(0.74_0.17_85_/_0.18)]',
);
