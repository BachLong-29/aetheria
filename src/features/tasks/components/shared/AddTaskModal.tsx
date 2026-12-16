'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { Modal, ModalHead, ModalBody, ModalFoot } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useCreateTask } from '@/features/dashboard/hooks/useCreateTask';
import { SessionPlanner, type PlannerTask } from '@/features/schedule/components/SessionPlanner';
import type { CreateTaskPayload } from '@/types';

import { TaskForm, type TaskFormValues, type TaskFormHandle } from './TaskForm';

/** Format a Date using local timezone — avoids UTC off-by-one for UTC+ users. */
function toLocalDate(d: Date): string {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface AddTaskModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  /** Pre-fill all fields — used when cloning an existing task */
  defaultValues?: Partial<TaskFormValues>;
  /** Attach the created task to this project */
  projectId?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AddTaskModal({
  open,
  onClose,
  onSaved,
  defaultValues,
  projectId,
}: AddTaskModalProps) {
  const t = useTranslations('tasks');
  const tCommon = useTranslations('common');
  const { mutate: createTask, isPending } = useCreateTask();
  const formRef = useRef<TaskFormHandle>(null);
  const [canSave, setCanSave] = useState(false);
  // Task awaiting session planning (opened after a create that carried an estimate)
  const [plannerTask, setPlannerTask] = useState<PlannerTask | null>(null);

  function handleSubmit(values: TaskFormValues) {
    const startDate = values.startDate ? toLocalDate(values.startDate) : undefined;

    const payload: CreateTaskPayload = {
      name: values.name,
      note: values.note || undefined,
      icon: values.icon,
      tagId: values.tagId,
      color: values.color,
      startDate,
      endDate: values.endDate ? toLocalDate(values.endDate) : undefined,
      duration:
        values.duration && !Number.isNaN(parseInt(values.duration, 10))
          ? parseInt(values.duration, 10)
          : undefined,
      dependencies: values.dependencies,
      projectId: projectId ?? (values.projectId || undefined),
      attachments: values.attachments.length > 0 ? values.attachments : undefined,
    };

    createTask(payload, {
      onSuccess: (created) => {
        onSaved?.();
        onClose();
        // Offer session planning when the task has both an estimate and a scheduled date
        if (created?.duration && created?.startDate) {
          setPlannerTask({
            id: created.id,
            name: created.name,
            icon: created.icon,
            color: created.color,
            duration: created.duration,
            startDate: created.startDate,
            endDate: created.endDate,
          });
        }
      },
    });
  }

  const defaultStart = defaultValues?.startDate ?? null;

  return (
    <>
      <Modal open={open} onClose={onClose} maxWidth="560px" bottomSheet scrollable>
        <ModalHead tag={t('addTaskModal.tag')} title={t('addTaskModal.title')} />
        <ModalBody scrollable className="px-4 sm:px-6">
          <TaskForm
            ref={formRef}
            mode="create"
            defaultValues={{ startDate: defaultStart, ...defaultValues }}
            hideProject={!!projectId}
            onSubmit={handleSubmit}
            onCanSaveChange={setCanSave}
            saving={isPending}
          />
        </ModalBody>
        <ModalFoot>
          <div className="grid w-full grid-cols-2 gap-3">
            <Button
              variant="ghost"
              onClick={onClose}
              disabled={isPending}
              className="w-full justify-center"
            >
              {tCommon('cancel')}
            </Button>
            <Button
              variant="primary"
              onClick={() => formRef.current?.submit()}
              disabled={isPending || !canSave}
              className="w-full justify-center"
            >
              {isPending ? t('addTaskModal.buttons.saving') : t('addTaskModal.buttons.create')}
            </Button>
          </div>
        </ModalFoot>
      </Modal>

      {/* Session planner — opens after creating a task that has an estimate */}
      <SessionPlanner
        open={plannerTask !== null}
        task={plannerTask}
        onClose={() => setPlannerTask(null)}
      />
    </>
  );
}
