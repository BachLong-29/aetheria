'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { cn } from '@/libs/utils';

import { Button } from './Button';
import { Modal, ModalBody, ModalFoot, ModalHead } from './Modal';

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  /** What is being confirmed; often names the item, so it may be long. */
  title: ReactNode;
  /** The action in a few words, above the title: "Delete account". */
  tag?: string;
  /** Glyph before the title. Rose when `danger`. */
  icon?: ReactNode;
  message?: ReactNode;
  confirmLabel: string;
  /** Defaults to the shared "Cancel". */
  cancelLabel?: string;
  /** Rose accent and a danger confirm button. On by default: most confirmations destroy something. */
  danger?: boolean;
  /** The action is running: spins the confirm button and locks both. */
  loading?: boolean;
  /** Greys out confirm without spinning, e.g. while a check runs or the action is blocked. */
  confirmDisabled?: boolean;
  /** Extra content between the message and the buttons, e.g. a warning or a checkbox. */
  children?: ReactNode;
  maxWidth?: string;
}

/** The one "are you sure?" dialog; every destructive confirmation goes through it. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  tag,
  icon,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  loading = false,
  confirmDisabled = false,
  children,
  maxWidth = '380px',
}: ConfirmDialogProps) {
  const tCommon = useTranslations('common');

  return (
    <Modal open={open} onClose={onClose} maxWidth={maxWidth}>
      <ModalHead
        tag={tag}
        title={
          <>
            {icon ? <span className={cn(danger && 'text-[var(--rose)]')}>{icon}</span> : null}
            {icon ? ' ' : null}
            {title}
          </>
        }
      />
      <ModalBody>
        {message ? (
          <div className="text-[13px] leading-relaxed text-[var(--text-mid)]">{message}</div>
        ) : null}
        {children}
      </ModalBody>
      <ModalFoot>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={loading}
            className="w-full justify-center sm:w-auto"
          >
            {cancelLabel ?? tCommon('cancel')}
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={onConfirm}
            isLoading={loading}
            disabled={loading || confirmDisabled}
            className="w-full justify-center sm:w-auto"
          >
            {confirmLabel}
          </Button>
        </div>
      </ModalFoot>
    </Modal>
  );
}
