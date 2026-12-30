'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { cn } from '@/libs/utils';

/**
 * Open modals, oldest first. A modal opened from inside another (an icon sheet over a form)
 * must be the only one Escape closes, so each listener checks it is on top.
 */
const openModals: string[] = [];

/** For a full-screen layer under the modals: an Escape meant for them must not close it as well. */
export const isModalOpen = () => openModals.length > 0;

const closedListeners = new Set<() => void>();

/** Calls `listener` whenever the last open modal has closed. Returns the unsubscribe. */
export function onModalsClosed(listener: () => void): () => void {
  closedListeners.add(listener);
  return () => {
    closedListeners.delete(listener);
  };
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
  className?: string;
  /** Show an ✕ close button in the top-right corner */
  closeButton?: boolean;
  /** Constrain height to 90dvh and allow inner content to scroll */
  scrollable?: boolean;
  /** Extra inline styles merged onto the container (use for dynamic colors/overrides) */
  containerStyle?: CSSProperties;
  /**
   * On screens narrower than sm (640 px) render as a bottom sheet:
   * slides up from the bottom, full-width, top-rounded corners only.
   * On sm+ it falls back to the normal centered modal.
   */
  bottomSheet?: boolean;
}

export interface ModalHeadProps {
  tag?: string;
  title: ReactNode;
  className?: string;
}

export interface ModalBodyProps {
  children: ReactNode;
  className?: string;
  /** Makes the body flex-1 + overflow-y-auto (use when Modal has scrollable prop) */
  scrollable?: boolean;
}

export interface ModalFootProps {
  children: ReactNode;
  className?: string;
}

export function ModalHead({ tag, title, className }: ModalHeadProps) {
  return (
    <div className={cn('px-6 pt-5 pb-3 relative border-b border-[var(--border-lo)]', className)}>
      {tag && (
        <div className="[font-family:var(--f-title)] text-[9px] tracking-[0.3em] text-[var(--gold)] mb-1">
          {tag}
        </div>
      )}
      <div className="[font-family:var(--f-title)] text-[22px] font-bold tracking-[0.04em] text-[var(--text-hi)]">
        {title}
      </div>
    </div>
  );
}

export function ModalBody({ children, className, scrollable }: ModalBodyProps) {
  return (
    <div
      className={cn(
        'px-6 py-5 text-[13px] text-[var(--text-md)] leading-relaxed relative',
        scrollable && 'flex-1 overflow-y-auto',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ModalFoot({ children, className }: ModalFootProps) {
  return (
    <div className={cn('px-6 pb-5 pt-3 flex gap-2 justify-end relative', className)}>
      {children}
    </div>
  );
}

/**
 * Closes from its own buttons or Escape only. A click on the mask does nothing, so every modal
 * needs a visible way out: a Cancel/Close button in its footer, or `closeButton`.
 */
export function Modal({
  open,
  onClose,
  children,
  maxWidth = '420px',
  className,
  closeButton,
  scrollable,
  containerStyle,
  bottomSheet,
}: ModalProps) {
  const t = useTranslations('common');
  const id = useId();
  // Read through a ref: callers pass inline functions, and re-running the effect below on every
  // render would move this modal back to the top of the stack.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    openModals.push(id);
    // Keys pressed in a frame never reach this page, so Escape could not close the modal.
    if (document.activeElement instanceof HTMLIFrameElement) document.activeElement.blur();
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && openModals[openModals.length - 1] === id) onCloseRef.current();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openModals.splice(openModals.lastIndexOf(id), 1);
      if (openModals.length === 0) closedListeners.forEach((listener) => listener());
    };
  }, [id, open]);

  if (!open) return null;

  const modal = (
    <div
      className={cn(
        // Scrolls when the modal is taller than the screen, so its buttons can always be reached.
        // Centred with auto margins: `items-center` would cut the top off where no scroll gets to.
        'fixed inset-0 z-[1000] flex items-start justify-center overflow-x-hidden overflow-y-auto overscroll-contain',
        bottomSheet ? 'sm:p-4' : 'p-4',
      )}
      style={{ background: 'oklch(0.03 0.02 270 / 0.7)', backdropFilter: 'blur(6px)' }}
    >
      <div
        className={cn(
          'relative w-full overflow-hidden',
          bottomSheet ? 'mt-auto sm:my-auto' : 'my-auto',
          'border border-[var(--gold)] shadow-[var(--sh-4),var(--sh-glow-gold)]',
          bottomSheet
            ? 'max-w-none sm:max-w-[var(--modal-max-w)] rounded-t-[20px] sm:rounded-[var(--r-lg)] animate-sheet-in sm:animate-[modal-in_0.3s_cubic-bezier(0.34,1.56,0.64,1)]'
            : 'rounded-[20px] sm:rounded-[var(--r-lg)] animate-[modal-in_0.3s_cubic-bezier(0.34,1.56,0.64,1)]',
          scrollable && 'flex flex-col max-h-[90dvh] sm:max-h-[85vh]',
          className,
        )}
        style={{
          // A bottom sheet spans the screen; only the centred dialog from `sm` up is capped.
          ...(bottomSheet ? ({ '--modal-max-w': maxWidth } as React.CSSProperties) : { maxWidth }),
          background: 'linear-gradient(180deg, var(--bg-2), var(--bg-1))',
          ...containerStyle,
        }}
      >
        {closeButton && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3 right-3 z-10 w-7 h-7 flex items-center justify-center rounded-[var(--r-sm)] text-[var(--text-lo)] hover:text-[var(--text-hi)] hover:bg-[var(--panel2)] transition-all text-[13px]"
            aria-label={t('modal.close')}
          >
            ✕
          </button>
        )}
        <div
          className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-40"
          style={{
            background: 'radial-gradient(ellipse at top, var(--gold-glow), transparent 60%)',
          }}
        />
        {children}
      </div>
    </div>
  );

  // Portalled so `fixed` covers the viewport even when this modal is opened from inside another,
  // whose open animation leaves a transform that would otherwise become the containing block.
  return typeof document === 'undefined' ? modal : createPortal(modal, document.body);
}
