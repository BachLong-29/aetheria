'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { Modal, ModalHead } from '@/components/ui/Modal';
import { usePathname } from '@/i18n/navigation';
import { useUIStore } from '@/stores/ui.store';

import { AssistantChat } from './AssistantChat';

/**
 * The assistant as a bottom sheet, opened from the ＋ menu on any page.
 *
 * It is the same chat as `/assistant` (`AssistantChat`), so the stored conversation, proposals and
 * confirmations are shared. The chat only mounts while the sheet is open: a second copy running
 * beside the page would also try to take a message handed over from the Ctrl+K palette.
 */
export function AssistantSheet() {
  const t = useTranslations('assistant');
  const open = useUIStore((s) => s.assistantOpen);
  const close = useUIStore((s) => s.closeAssistant);
  const pathname = usePathname();
  const onAssistantPage = pathname.startsWith('/assistant');

  // The page itself is the full-size version; a sheet over it would be the same chat twice.
  useEffect(() => {
    if (open && onAssistantPage) close();
  }, [open, onAssistantPage, close]);

  return (
    <Modal open={open && !onAssistantPage} onClose={close} maxWidth="520px" bottomSheet closeButton>
      <ModalHead tag={t('eyebrow').toUpperCase()} title={t('title')} />
      <div className="flex h-[min(72dvh,560px)] flex-col">
        <AssistantChat />
      </div>
    </Modal>
  );
}
