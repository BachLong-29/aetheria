'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { ShowMoreButton } from '@/components/ui/ShowMoreButton';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/common/Icon';
import { IconPickerSheet } from '@/components/common/IconPickerSheet';
import { isUploadedIcon } from '@/components/common/icon-registry';
import { DatePicker } from '@/components/ui/DatePicker';
import { cn } from '@/libs/utils';
import type { Category, TaskColor, TaskStatus } from '@/types';
import { useCategories } from '@/features/dashboard/hooks/useCategories';
import { useCreateCategory } from '@/features/dashboard/hooks/useCreateCategory';
import { useTaskSearch } from '@/features/dashboard/hooks/useTaskSearch';
import { useProjects } from '@/features/projects/hooks/useProjects';

import { TaskAttachmentsField } from './TaskAttachmentsField';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TaskFormValues {
  name: string;
  note: string;
  icon: string;
  tagId: string;
  color: TaskColor;
  status: TaskStatus;
  startDate: Date | null;
  endDate: Date | null;
  /** minutes as numeric string, or empty */
  duration: string;
  /** array of sourceIds */
  dependencies: string[];
  attachments: string[];
  /** Project ObjectId this task belongs to — empty string = none */
  projectId: string;
}

export interface TaskFormHandle {
  submit: () => void;
}

export interface TaskFormProps {
  mode: 'create' | 'edit';
  defaultValues?: Partial<TaskFormValues>;
  /** sourceId of the task being edited — excluded from dependency options */
  editingId?: string;
  /** Hide the project picker — used when the modal is already scoped to a project */
  hideProject?: boolean;
  onSubmit: (values: TaskFormValues) => void;
  /** Called whenever canSave changes so the parent can control the submit button */
  onCanSaveChange?: (canSave: boolean) => void;
  saving?: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const COLOR_OPTIONS: { value: TaskColor; label: string; css: string }[] = [
  { value: 'gold', label: 'Gold', css: 'oklch(0.74 0.17 85)' },
  { value: 'mint', label: 'Mint', css: 'oklch(0.76 0.14 162)' },
  { value: 'violet', label: 'Violet', css: 'oklch(0.66 0.22 295)' },
  { value: 'cyan', label: 'Cyan', css: 'oklch(0.76 0.16 205)' },
  { value: 'rose', label: 'Rose', css: 'oklch(0.72 0.18 5)' },
  { value: 'amber', label: 'Amber', css: 'oklch(0.76 0.16 55)' },
  { value: 'blue', label: 'Blue', css: 'oklch(0.65 0.18 250)' },
];

const STATUS_VALUES: TaskStatus[] = ['todo', 'in_progress', 'pending', 'waiting', 'done'];

/** Pre-selected so a new task can be saved without opening the emoji picker. */
const DEFAULT_ICON = '📄';
/** Name of the category auto-selected for new tasks when present in the user's list. */
const DEFAULT_CATEGORY_NAME = 'task';

// ─── Component ────────────────────────────────────────────────────────────────

export const TaskForm = forwardRef<TaskFormHandle, TaskFormProps>(function TaskForm(
  { mode, defaultValues, editingId, hideProject, onSubmit, onCanSaveChange, saving },
  ref,
) {
  const t = useTranslations('tasks');
  // ── Form state ───────────────────────────────────────────────────────────────
  const [name, setName] = useState(defaultValues?.name ?? '');
  const [note, setNote] = useState(defaultValues?.note ?? '');
  const [icon, setIcon] = useState(defaultValues?.icon ?? DEFAULT_ICON);
  const [tagId, setTagId] = useState(defaultValues?.tagId ?? '');
  const [color, setColor] = useState<TaskColor>(defaultValues?.color ?? 'gold');
  const [status, setStatus] = useState<TaskStatus>(defaultValues?.status ?? 'todo');
  const [startDate, setStartDate] = useState<Date | null>(defaultValues?.startDate ?? null);
  const [endDate, setEndDate] = useState<Date | null>(defaultValues?.endDate ?? null);
  const [duration, setDuration] = useState(defaultValues?.duration ?? '');
  const [deps, setDeps] = useState<string[]>(defaultValues?.dependencies ?? []);
  const [attachments, setAttachments] = useState<string[]>(defaultValues?.attachments ?? []);
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? '');

  // ── UI state ─────────────────────────────────────────────────────────────────
  const [showPicker, setShowPicker] = useState(false);
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [depQuery, setDepQuery] = useState('');
  // Create opens with only what a task needs to be saved. A clone arrives with optional fields
  // filled in, so it starts expanded: nothing is copied out of sight.
  const [expanded, setExpanded] = useState(
    () =>
      !!(
        defaultValues?.note ||
        defaultValues?.duration ||
        defaultValues?.endDate ||
        defaultValues?.projectId ||
        defaultValues?.dependencies?.length ||
        defaultValues?.attachments?.length
      ),
  );

  // ── Data hooks ───────────────────────────────────────────────────────────────
  const { data: categories = [] } = useCategories();
  const { mutate: createCategory, isPending: isAddingCat } = useCreateCategory();
  const { data: depResults = [] } = useTaskSearch(depQuery, 10, editingId);
  const { data: projects = [] } = useProjects('active');
  const statusOptions = STATUS_VALUES.map((value) => ({
    value,
    label:
      value === 'todo'
        ? '○  To Do'
        : value === 'in_progress'
          ? '◈  In Progress'
          : value === 'pending'
            ? '⏳  Pending'
            : value === 'waiting'
              ? '◷  Waiting'
              : '✓  Done',
  })).map((option) => ({
    ...option,
    label:
      option.value === 'todo'
        ? `○  ${t('taskAllView.status.todo')}`
        : option.value === 'in_progress'
          ? `◈  ${t('taskAllView.status.inProgress')}`
          : option.value === 'pending'
            ? `⏳  ${t('taskAllView.status.pending')}`
            : option.value === 'waiting'
              ? `◷  ${t('taskAllView.status.waiting')}`
              : `✓  ${t('taskAllView.status.done')}`,
  }));

  // ── Derived ──────────────────────────────────────────────────────────────────
  const defaultCategory = (categories as Category[]).find(
    (c) => c.name.toLowerCase() === DEFAULT_CATEGORY_NAME,
  );
  const resolvedTagId =
    tagId || defaultCategory?.id || (categories.length > 0 ? (categories[0] as Category).id : '');

  const categoryOptions = (categories as Category[]).map((cat) => ({
    value: cat.id,
    label: cat.name,
  }));

  const dateError =
    startDate && endDate && endDate.getTime() < startDate.getTime()
      ? 'End date must be on or after start date.'
      : '';

  // A date error keeps the section open: it is why the button is off.
  const showOptional = expanded || !!dateError;

  const durationNum = duration ? parseInt(duration, 10) : NaN;
  const durationHint =
    !Number.isNaN(durationNum) && durationNum > 0
      ? `≈ ${Math.floor(durationNum / 60) > 0 ? `${Math.floor(durationNum / 60)}h ` : ''}${durationNum % 60}m`
      : '';

  const canSave = name.trim().length > 0 && !!icon && !!resolvedTagId && !dateError;

  const visibleDepIds = new Set(depResults.map((t) => t.id));
  const hiddenSelectedCount = deps.filter((id) => !visibleDepIds.has(id)).length;

  // ── Handlers ─────────────────────────────────────────────────────────────────
  function toggleDep(id: string) {
    setDeps((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  function handleAddCategory() {
    const trimmed = newCatName.trim();
    if (!trimmed || isAddingCat) return;
    createCategory(
      { name: trimmed },
      {
        onSuccess: (cat) => {
          setTagId((cat as Category).id);
          setNewCatName('');
          setShowAddCat(false);
        },
      },
    );
  }

  function handleSubmit() {
    if (!canSave || saving) return;
    onSubmit({
      name: name.trim(),
      note: note.trim(),
      icon,
      tagId: resolvedTagId,
      color,
      status,
      startDate,
      endDate,
      duration,
      dependencies: deps,
      attachments,
      projectId,
    });
  }

  // ── Expose submit handle + notify parent of canSave ──────────────────────────
  const submitRef = useRef(handleSubmit);
  submitRef.current = handleSubmit;
  useImperativeHandle(ref, () => ({ submit: () => submitRef.current() }));

  const onCanSaveChangeRef = useRef(onCanSaveChange);
  onCanSaveChangeRef.current = onCanSaveChange;
  useEffect(() => {
    onCanSaveChangeRef.current?.(canSave);
  }, [canSave]);

  // ─── Render ──────────────────────────────────────────────────────────────────
  const identityField = (
    <>
      {/* ── Icon + name ───────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        {/* Bottom-aligned, so the icon sits level with the name box whatever their labels do. */}
        <div className="flex items-end gap-3">
          <div className="flex shrink-0 flex-col gap-1.5">
            <label className={fieldLabel}>
              {t('taskForm.labels.icon')} <span className={requiredMark}>*</span>
            </label>
            <button
              type="button"
              onClick={() => setShowPicker(true)}
              aria-haspopup="dialog"
              className={cn(
                iconBtn,
                showPicker && 'border-[var(--gold)] shadow-[0_0_10px_oklch(0.74_0.17_85_/_0.3)]',
                icon && 'border-[oklch(0.74_0.17_85_/_0.5)]',
              )}
              title={t('taskForm.iconPicker.pickEmoji')}
            >
              {icon ? (
                <span className="text-[22px] leading-none">
                  <Icon icon={icon} />
                </span>
              ) : (
                <span className="text-[10px] text-[var(--text-lo)]">
                  {t('taskForm.iconPicker.pick')}
                </span>
              )}
            </button>
          </div>
          <Input
            containerClassName="flex-1"
            labelClassName="text-[10px] font-bold tracking-[0.12em]"
            label={t('taskForm.labels.name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder={t('taskForm.placeholders.name')}
            onKeyDown={(e) => e.key === 'Enter' && canSave && handleSubmit()}
          />
        </div>
        {isUploadedIcon(icon) && (
          <p className="text-[9px] text-[var(--text-lo)]">
            {t('taskForm.iconPicker.uploadedHint')}
          </p>
        )}
        {showPicker && (
          <IconPickerSheet
            title={t('taskForm.labels.icon')}
            value={icon}
            onChange={setIcon}
            onClose={() => setShowPicker(false)}
          />
        )}
      </div>
    </>
  );

  const projectField = (
    <>
      {/* ── Project ───────────────────────────────────────────────────── */}
      {!hideProject && (
        <div className="flex flex-col gap-1.5">
          <label className={fieldLabel}>
            {t('taskForm.labels.project')}{' '}
            <span className={optionalMark}>{t('taskForm.optional')}</span>
          </label>
          {projects.length === 0 ? (
            <p className="text-[10px] text-[var(--text-lo)]">{t('taskForm.project.empty')}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-[88px] overflow-y-auto">
              <button
                type="button"
                onClick={() => setProjectId('')}
                className={cn(catChip, projectId === '' && catChipActive)}
              >
                {t('taskForm.project.none')}
              </button>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setProjectId(p.id)}
                  className={cn(catChip, projectId === p.id && catChipActive)}
                  title={p.name}
                >
                  <span className="mr-1">
                    <Icon icon={p.icon} />
                  </span>
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );

  const statusField = (
    <>
      {/* ── Status (edit mode only) ────────────────────────────────────── */}
      {mode === 'edit' && (
        <Select
          label={t('taskForm.labels.status')}
          value={status}
          onValueChange={(v) => setStatus(v as TaskStatus)}
          options={statusOptions}
        />
      )}
    </>
  );

  const dateFields = (
    <>
      {/* ── Dates ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3">
        <DatePicker
          label={t('taskForm.labels.startDate')}
          value={startDate}
          onChange={(d) => {
            setStartDate(d);
            // If endDate falls before the new startDate, advance it to match
            if (endDate && d && endDate.getTime() < d.getTime()) {
              setEndDate(d);
            }
          }}
          onClear={() => setStartDate(null)}
        />
        <DatePicker
          label={t('taskForm.labels.endDate')}
          value={endDate}
          onChange={setEndDate}
          onClear={() => setEndDate(null)}
          placeholder={t('taskForm.placeholders.endDate')}
        />
      </div>
      {dateError && <p className="text-[10px] text-[var(--rose)] -mt-2">{dateError}</p>}
    </>
  );

  const durationField = (
    <>
      {/* ── Duration ──────────────────────────────────────────────────── */}
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <Input
            label={t('taskForm.labels.duration')}
            type="number"
            min={1}
            max={1440}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder={t('taskForm.placeholders.duration')}
          />
        </div>
        {durationHint && (
          <span className="text-[11px] text-[var(--text-lo)] pb-2.5 shrink-0">{durationHint}</span>
        )}
      </div>
    </>
  );

  const categoryField = (
    <>
      {/* ── Category ──────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label className={fieldLabel}>
            {t('taskForm.labels.category')} <span className={requiredMark}>*</span>
          </label>
          <button
            type="button"
            onClick={() => setShowAddCat((v) => !v)}
            className="text-[9px] font-bold tracking-[0.08em] uppercase font-[var(--font-title)] text-[var(--text-lo)] hover:text-[var(--gold)] transition-colors cursor-pointer"
          >
            {showAddCat ? t('taskForm.categoryActions.cancel') : t('taskForm.categoryActions.new')}
          </button>
        </div>

        {showAddCat && (
          <div className="flex gap-2 mb-1">
            <Input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder={t('taskForm.placeholders.categoryName')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddCategory();
                if (e.key === 'Escape') setShowAddCat(false);
              }}
              autoFocus
            />
            <Button variant="primary" size="sm" onClick={handleAddCategory} disabled={isAddingCat}>
              {isAddingCat ? '…' : t('taskForm.categoryActions.add')}
            </Button>
          </div>
        )}

        {/* A dropdown rather than a wrap of chips: the list keeps growing, and
            three rows of pills were pushing the rest of the form off screen. */}
        <Select
          value={resolvedTagId}
          onValueChange={setTagId}
          options={categoryOptions}
          searchable
          selectedFirst
        />
      </div>
    </>
  );

  const colorField = (
    <>
      {/* ── Color ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <span className={fieldLabel}>{t('taskForm.labels.color')}</span>
        <div className="flex items-center gap-2.5">
          {COLOR_OPTIONS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.label}
              onClick={() => setColor(c.value)}
              className={cn(
                'w-6 h-6 rounded-full border-2 transition-all duration-150',
                color === c.value
                  ? 'border-white scale-[1.2] shadow-[0_0_10px_oklch(0.74_0.17_85_/_0.5)]'
                  : 'border-transparent opacity-50 hover:opacity-90 hover:scale-105',
              )}
              style={{ background: c.css }}
            />
          ))}
        </div>
      </div>
    </>
  );

  const noteField = (
    <>
      {/* ── Note ──────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <label className={fieldLabel}>
          {t('taskForm.labels.note')} <span className={optionalMark}>{t('taskForm.optional')}</span>
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={5}
          maxLength={500}
          placeholder={t('taskForm.placeholders.note')}
          className={textareaClass}
        />
      </div>
    </>
  );

  const attachmentsField = (
    <>
      {/* ── Attachments ───────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <label className={fieldLabel}>
          {t('taskForm.labels.attachments')}{' '}
          <span className={optionalMark}>{t('taskForm.optionalMax3')}</span>
        </label>
        <TaskAttachmentsField value={attachments} onChange={setAttachments} />
      </div>
    </>
  );

  const dependenciesField = (
    <>
      {/* ── Dependencies ──────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <label className={fieldLabel}>
          {t('taskForm.labels.dependencies')}{' '}
          <span className={optionalMark}>{t('taskForm.optional')}</span>
        </label>
        <p className="text-[10px] text-[var(--text-lo)] -mt-0.5">
          {t('taskForm.dependencies.help')}
        </p>
        <input
          type="text"
          value={depQuery}
          onChange={(e) => setDepQuery(e.target.value)}
          placeholder={t('taskForm.placeholders.searchTasks')}
          className={depSearchInput}
        />
        {depResults.length === 0 ? (
          <p className="text-[10px] text-[var(--text-lo)] text-center py-2">
            {t('taskForm.dependencies.noneFound')}
          </p>
        ) : (
          <div className="flex flex-col gap-1 max-h-[130px] overflow-y-auto">
            {depResults.map((t) => (
              <label key={t.id} className={depRow}>
                <input
                  type="checkbox"
                  checked={deps.includes(t.id)}
                  onChange={() => toggleDep(t.id)}
                  className="accent-[var(--gold)] w-3 h-3 cursor-pointer shrink-0"
                />
                <span className="text-[14px] shrink-0">
                  <Icon icon={t.icon} />
                </span>
                <span className="text-[11px] text-[var(--text-hi)] flex-1 truncate">{t.name}</span>
                <span className="text-[10px] text-[var(--text-lo)] shrink-0">{t.startDate}</span>
              </label>
            ))}
          </div>
        )}
        {hiddenSelectedCount > 0 && (
          <p className="text-[10px] text-[var(--text-lo)]">
            {t('taskForm.dependencies.hiddenSelected', { count: hiddenSelectedCount })}
          </p>
        )}
      </div>
    </>
  );

  if (mode === 'edit') {
    return (
      <div className="flex flex-col gap-4">
        {identityField}
        {projectField}
        {statusField}
        {dateFields}
        {durationField}
        {categoryField}
        {colorField}
        {noteField}
        {attachmentsField}
        {dependenciesField}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {identityField}
      {categoryField}
      {/* Hidden rather than unmounted: an upload in progress must survive a collapse. */}
      <div hidden={!showOptional} className="flex flex-col gap-4">
        {projectField}
        {dateFields}
        {durationField}
        {colorField}
        {noteField}
        {attachmentsField}
        {dependenciesField}
      </div>
      {/* One full-width row that cannot be missed. Once open it stays pinned to the bottom of the
          scrolling body, so "show less" is never something to go looking for. */}
      <div className={cn(showOptional && moreTogglePinned)}>
        <ShowMoreButton expanded={showOptional} onClick={() => setExpanded((v) => !v)}>
          {showOptional ? t('taskForm.showLess') : t('taskForm.showMore')}
        </ShowMoreButton>
      </div>
    </div>
  );
});

// ─── Style constants ──────────────────────────────────────────────────────────

const fieldLabel =
  'block text-[10px] font-bold tracking-[0.12em] uppercase text-[var(--text-md)] font-[var(--font-title)]';
const requiredMark = 'text-[var(--rose)]';
const optionalMark =
  'normal-case tracking-normal font-normal text-[var(--text-lo)] ml-1 text-[10px]';

/** `-bottom-5` cancels the modal body's bottom padding; the fill hides the fields passing under. */
const moreTogglePinned = 'sticky -bottom-5 z-10 bg-[var(--bg-1)] py-3';

const iconBtn = cn(
  // As tall as the name box beside it.
  'w-[42px] h-[42px] shrink-0 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--bg-2)]',
  'flex items-center justify-center cursor-pointer transition-all duration-150',
  'hover:border-[var(--border-hi)] hover:bg-[var(--bg-3)]',
);

const textareaClass = cn(
  'w-full rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--bg-2)]',
  'px-4 py-2.5 text-[13px] text-[var(--text-hi)] placeholder:text-[var(--text-dim)]',
  'hover:border-[var(--border-hi)] hover:bg-[var(--bg-3)]',
  'focus:border-[var(--gold)] focus:outline-none',
  'focus:shadow-[0_0_0_3px_oklch(0.78_0.16_82_/_0.15)]',
  'resize-none transition-all duration-[180ms]',
);

const catChip = cn(
  'px-2.5 py-1 rounded-full border border-[var(--border)] text-[10px] font-medium',
  'text-[var(--text-md)] bg-[var(--bg-2)] cursor-pointer transition-all',
  'hover:border-[var(--gold)] hover:text-[var(--text-hi)]',
);
const catChipActive = cn(
  'border-[var(--gold)] text-[var(--gold)]',
  'bg-[oklch(0.74_0.17_85_/_0.1)] shadow-[0_0_6px_oklch(0.74_0.17_85_/_0.3)]',
);

const depSearchInput = cn(
  'w-full rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--bg-2)]',
  'px-3 py-2 text-[12px] text-[var(--text-hi)] placeholder:text-[var(--text-dim)]',
  'hover:border-[var(--border-hi)] hover:bg-[var(--bg-3)]',
  'focus:border-[var(--gold)] focus:outline-none',
  'focus:shadow-[0_0_0_3px_oklch(0.78_0.16_82_/_0.15)]',
  'transition-all duration-[180ms]',
);

const depRow = cn(
  'flex items-center gap-2 px-2.5 py-1.5 rounded-[var(--r-sm)]',
  'bg-[var(--bg-2)] border border-[var(--border)] cursor-pointer',
  'hover:border-[oklch(0.74_0.17_85_/_0.35)] transition-colors',
);
