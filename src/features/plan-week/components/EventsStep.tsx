'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Icon } from '@/components/common/Icon';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { dayLabel } from '@/features/dashboard/components/schedule/week-strip';
import { EventFormModal } from '@/features/events/components/EventFormModal';
import { OccurrenceModal } from '@/features/events/components/OccurrenceModal';
import {
  useEventOccurrences,
  useEvents,
  useOverrideEvent,
} from '@/features/events/hooks/useEvents';
import type { EventDTO } from '@/types';
import type { EventOccurrence } from '@/types/event';

import { eventsOutsideWeek } from '../utils/week-plan';
import { DayGroup, groupByDay, rowBtn, StepShell } from './StepShell';

export function EventsStep({ from, to }: { from: string; to: string }) {
  const t = useTranslations('planWeek');
  const { data: occurrences = [], isLoading } = useEventOccurrences(from, to);
  const { data: rules = [] } = useEvents();
  const { mutate: override } = useOverrideEvent();
  const [moving, setMoving] = useState<EventOccurrence | null>(null);
  const [form, setForm] = useState<{ event: EventDTO | null } | null>(null);

  const groups = groupByDay(occurrences, (o) => o.date);
  // Events not happening this week, so one on the wrong date can still be found and fixed.
  const others = eventsOutsideWeek(rules, occurrences);

  return (
    <StepShell title={t('events.title')} hint={t('events.hint')}>
      <div className="flex flex-wrap items-center gap-2">
        {others.length > 0 && (
          <Select
            value=""
            searchable
            placeholder={t('events.findOther')}
            containerClassName="w-[240px]"
            triggerClassName="h-[34px] px-3 py-1.5 text-[12px]"
            options={others.map((e) => ({
              value: e.id,
              label: (
                <span className="flex min-w-0 items-center gap-2">
                  <Icon icon={e.icon} className="shrink-0 text-[16px]" />
                  <span className="truncate">
                    {e.title} · {e.startDate.slice(0, 10)}
                  </span>
                  {e.paused && (
                    <span className="shrink-0 text-[10px] uppercase text-[var(--text-lo)]">
                      ⏸ {t('events.paused')}
                    </span>
                  )}
                </span>
              ),
              searchText: e.title,
            }))}
            onValueChange={(id) => {
              const rule = others.find((e) => e.id === id);
              if (rule) setForm({ event: rule });
            }}
          />
        )}
        <Button
          variant="primary"
          size="sm"
          className="ml-auto"
          onClick={() => setForm({ event: null })}
        >
          + {t('events.add')}
        </Button>
      </div>

      {isLoading ? (
        <p className="text-[12px] text-[var(--text-lo)]">…</p>
      ) : groups.length === 0 ? (
        <p className="text-[12px] text-[var(--text-lo)]">{t('events.empty')}</p>
      ) : (
        groups.map(([day, list]) => (
          <DayGroup key={day} label={dayLabel(day)}>
            {list.map((o) => (
              <div key={o.id} className="flex items-center gap-2 text-[13px] text-[var(--text-hi)]">
                <Icon icon={o.icon} className="text-[16px]" />
                <span className="min-w-0 flex-1 truncate">{o.title}</span>
                <span className="text-[11px] text-[var(--text-lo)]">
                  {o.allDay ? t('events.allDay') : (o.startTime ?? '')}
                </span>
                <button
                  type="button"
                  className={rowBtn}
                  aria-label={`${t('events.moveSkip')}: ${o.title}`}
                  onClick={() => setMoving(o)}
                >
                  {t('events.moveSkip')}
                </button>
                <button
                  type="button"
                  className={rowBtn}
                  aria-label={`${t('events.edit')}: ${o.title}`}
                  disabled={!rules.some((r) => r.id === o.eventId)}
                  onClick={() => {
                    const rule = rules.find((r) => r.id === o.eventId);
                    if (rule) setForm({ event: rule });
                  }}
                >
                  {t('events.edit')}
                </button>
              </div>
            ))}
          </DayGroup>
        ))
      )}

      <OccurrenceModal
        occurrence={moving}
        onClose={() => setMoving(null)}
        onMove={(occ, change) => {
          override({ id: occ.eventId, date: occ.date, ...change });
          setMoving(null);
        }}
        onSkip={(occ) => {
          override({ id: occ.eventId, date: occ.date, cancelled: true });
          setMoving(null);
        }}
      />
      <EventFormModal
        open={form !== null}
        onClose={() => setForm(null)}
        event={form?.event ?? null}
      />
    </StepShell>
  );
}
