'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { financeEndpoints } from '@/services/endpoints/finance';
import { useUIStore } from '@/stores/ui.store';
import type { CreateDebtPayload, CreateDebtPaymentPayload } from '@/types/finance';

const KEY = ['finance', 'debts'];

export function useDebts() {
  return useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const { data } = await financeEndpoints.listDebts();
      return data.data ?? [];
    },
  });
}

/** Every debt write: reload the list afterwards, and show what the server refused. */
function useDebtWrite<T>(run: (input: T) => Promise<unknown>, fallback: string) {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  return useMutation({
    mutationFn: run,
    onError: (error: { response?: { data?: { message?: string } } }) =>
      addToast({ type: 'error', message: error.response?.data?.message ?? fallback }),
    // Also after a refusal: what is on screen may be why it was refused.
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useSaveDebt(fallback: string) {
  return useDebtWrite(
    ({ id, ...payload }: CreateDebtPayload & { id?: string }) =>
      id
        ? financeEndpoints.updateDebt(id, {
            ...payload,
            // An emptied field has to be cleared, not left as it was.
            dueDate: payload.dueDate ?? null,
            note: payload.note ?? null,
          })
        : financeEndpoints.createDebt(payload),
    fallback,
  );
}

export function useDeleteDebt(fallback: string) {
  return useDebtWrite((id: string) => financeEndpoints.removeDebt(id), fallback);
}

export function useAddDebtPayment(fallback: string) {
  return useDebtWrite(
    ({ id, ...payload }: CreateDebtPaymentPayload & { id: string }) =>
      financeEndpoints.addDebtPayment(id, payload),
    fallback,
  );
}

export function useDeleteDebtPayment(fallback: string) {
  return useDebtWrite(
    ({ id, paymentId }: { id: string; paymentId: string }) =>
      financeEndpoints.removeDebtPayment(id, paymentId),
    fallback,
  );
}
