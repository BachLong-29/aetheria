'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { isModalOpen, onModalsClosed } from '@/components/ui/Modal';
import { useFinanceUIStore } from '@/features/finance/stores/finance-ui.store';
import { useRedeemReward } from '@/features/marketplace/hooks/useRedeemReward';
import { toLocalDate } from '@/features/tasks/utils/date.utils';
import { usePathname } from '@/i18n/navigation';
import { useUIStore } from '@/stores/ui.store';
import type { CalendarItem } from '@/types';

import { useClaimGift } from '../hooks/useAnnouncement';
import { useItemDetails } from '../hooks/useItemDetails';
import { useItemTicks } from '../hooks/useItemTicks';
import { useWorldState } from '../hooks/useWorldState';
import { worldId } from '../utils/world-state';

/**
 * The Living World: the day as a floating isle in 3D, full screen over the app.
 *
 * The world is a self-contained page (`public/living-world/`: Three.js, GSAP and its own UI, with
 * no build step), so it runs in a frame of its own and cannot disturb the app's styles or state.
 * It shows the person's own data: this side loads it with the app's hooks and hands it over by
 * `postMessage` (the messages are listed in `world/data/adapter.js`). The world can change two
 * things: whether an item is done, which reward is redeemed and whether the season gift is claimed,
 * and all are saved here. Creating is
 * done in the app's own dialogs, which open over the world.
 * The frame is only mounted while open, so nothing of it loads (or draws) until it is asked for.
 */
export function LivingMode() {
  const open = useUIStore((s) => s.livingModeOpen);
  return open ? <LivingWorldFrame /> : null;
}

/** What the world's "Add new" menu can open: the app's own dialogs, which lie over the world. */
const CREATE: Record<string, () => void> = {
  assistant: () => useUIStore.getState().openAssistant(),
  note: () => useUIStore.getState().openNotes(),
  task: () => useUIStore.getState().openQuickAddTask(),
  quest: () => useUIStore.getState().openQuickAddQuest(),
  habit: () => useUIStore.getState().openQuickAddHabit(),
  transaction: () => useUIStore.getState().openQuickAddTransaction(),
};

function LivingWorldFrame() {
  const t = useTranslations('dashboard');
  const close = useUIStore((s) => s.closeLivingMode);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  /** Counts the times the world booted and asked for its data: again after a reload of the frame. */
  const [boots, setBoots] = useState(0);
  const [day, setDay] = useState(() => toLocalDate(new Date()));
  const { ticks, tick } = useItemTicks();
  const { mutateAsync: redeem } = useRedeemReward();
  const { mutateAsync: claimGift } = useClaimGift();
  const { state, items, failed, retry } = useWorldState(day, ticks);
  /** The item opened in the world, by its id there. */
  const [openId, setOpenId] = useState<string | null>(null);
  const openItem = openId ? items.find((item) => worldId(item) === openId) : undefined;

  const send = useCallback((message: object) => {
    frame.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  // A link in the assistant's chat leads to a page of the app, which the world would cover.
  const pathname = usePathname();
  // With the query: a habit's link only changes the dashboard's tab.
  const page = `${pathname}?${useSearchParams()}`;
  const [openedOn] = useState(page);
  useEffect(() => {
    if (page !== openedOn) close();
  }, [page, openedOn, close]);

  // The app's dialogs take the focus out of the frame. It goes back once they are gone, or the
  // world's own keys would be dead and Escape would leave Living mode instead of stepping back.
  const paletteOpen = useUIStore((s) => s.searchOpen || s.quickAddTransactionOpen);
  useEffect(() => {
    if (paletteOpen) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const back = () => {
      clearTimeout(timer);
      // One dialog may open the next: only the last one gives the focus back.
      timer = setTimeout(() => {
        if (!isModalOpen()) frame.current?.focus();
      }, 0);
    };
    back();
    const stop = onModalsClosed(back);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [paletteOpen]);

  useEffect(() => {
    if (boots > 0 && state) send({ type: 'living-world:data', data: state });
  }, [boots, state, send]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || isModalOpen()) return;
      // The command palettes close themselves on this key.
      const { searchOpen, quickAddTransactionOpen } = useUIStore.getState();
      if (searchOpen || quickAddTransactionOpen) return;
      close();
    };
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === 'living-world:hello') {
        setReady(false);
        setOpenId(null);
        setDay(toLocalDate(new Date()));
        setBoots((n) => n + 1);
      }
      if (e.data?.type === 'living-world:day') setDay(e.data.day);
      if (e.data?.type === 'living-world:open') setOpenId(e.data.id);
      if (e.data?.type === 'living-world:tick') {
        const { id, done } = e.data as { id: string; done: boolean };
        const item = items.find((i) => worldId(i) === id);
        if (!item) {
          send({ type: 'living-world:ticked', id, done, ok: false, reason: 'failed' });
          return;
        }
        void tick(item, done).then((result) => {
          if (result) send({ type: 'living-world:ticked', id, done, ...result });
        });
      }
      if (e.data?.type === 'living-world:redeem') {
        const { id } = e.data as { id: string };
        redeem(id).then(
          () => send({ type: 'living-world:redeemed', id, ok: true }),
          (err: { response?: { data?: { message?: string } } }) =>
            send({
              type: 'living-world:redeemed',
              id,
              ok: false,
              reason: err.response?.data?.message,
            }),
        );
      }
      if (e.data?.type === 'living-world:claim-gift') {
        claimGift().then(
          () => send({ type: 'living-world:gift-claimed', ok: true }),
          (err: { response?: { status?: number } }) =>
            // 409: claimed somewhere else. Not something to try again.
            send({
              type: 'living-world:gift-claimed',
              ok: false,
              retry: err.response?.status !== 409,
            }),
        );
      }
      if (e.data?.type === 'living-world:hide-money') {
        useFinanceUIStore.setState({ amountsHidden: Boolean(e.data.hidden) });
      }
      if (e.data?.type === 'living-world:create') {
        // On /assistant the page under the world already is the chat.
        if (e.data.what === 'assistant' && pathname.startsWith('/assistant')) close();
        else CREATE[e.data.what as string]?.();
      }
      if (e.data?.type === 'living-world:shortcut') {
        // Pressed inside the frame: hand it to the listeners that own these keys.
        const { key } = e.data as { key: string };
        window.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey: true }));
      }
      if (e.data?.type === 'living-world:ready') setReady(true);
      if (e.data?.type === 'living-world:exit') close();
    };
    // Captured: a modal on top has closed itself by the time the key would bubble up to here.
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('message', onMessage);
    };
  }, [claimGift, close, items, pathname, redeem, send, tick]);

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#e7e3f8]"
      role="dialog"
      aria-modal="true"
      aria-label={t('quickAddMenu.living')}
    >
      <iframe
        ref={frame}
        title={t('quickAddMenu.living')}
        src="/living-world/index.html"
        className="h-full w-full border-0"
      />
      {openItem && <DetailsFeed key={openId} item={openItem} send={send} />}
      {/* Also after it is up: a week that fails to load must not pass for an empty one. */}
      {failed && (
        <div className="absolute inset-x-4 top-[calc(76px+env(safe-area-inset-top))] mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-[14px] text-black shadow-md">
          <span>{t('livingError')}</span>
          <button type="button" onClick={retry} className="shrink-0 font-semibold underline">
            {t('livingRetry')}
          </button>
        </div>
      )}
      {/* Once it is up, the world's own top bar holds the exit, clear of its other controls. Until
          then (or if it never loads) this one is the way out. */}
      {!ready && (
        <button
          type="button"
          onClick={close}
          aria-label={t('livingClose')}
          className="absolute right-3 top-[calc(12px+env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full border border-black/15 bg-white/85 text-[18px] leading-none text-black shadow-md"
        >
          ✕
        </button>
      )}
    </div>
  );
}

/** Loads what the world shows of its open item; mounted only while there is one. */
function DetailsFeed({ item, send }: { item: CalendarItem; send: (message: object) => void }) {
  const { details, failed } = useItemDetails(item);
  useEffect(() => {
    if (details || failed) send({ type: 'living-world:details', id: worldId(item), details });
  }, [details, failed, item, send]);
  return null;
}
