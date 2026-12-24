'use client';

import { useEffect } from 'react';

import { useQuery } from '@tanstack/react-query';

import { useRouter } from '@/i18n/navigation';
import { financeEndpoints } from '@/services/endpoints/finance';
import { useEditTransactionStore } from '@/stores/edit-transaction.store';

import { useFinanceCategories } from '../hooks/useFinanceCategories';
import { useWallets } from '../hooks/useWallets';
import { TransactionFormModal } from './TransactionFormModal';

/** The lists and the transaction are only fetched once something asks for an edit. */
function EditTransaction({ id }: { id: string }) {
  const router = useRouter();
  const close = useEditTransactionStore((state) => state.close);
  const { data: wallets } = useWallets();
  const { data: categories } = useFinanceCategories();
  const { data: transaction, isError } = useQuery({
    queryKey: ['finance', 'transactions', 'one', id],
    queryFn: async () => (await financeEndpoints.getTransaction(id)).data.data,
    retry: false,
    // The form is seeded once, so it must not start from a stale copy.
    gcTime: 0,
  });

  // Gone or unreachable: the list is still the place to sort it out.
  useEffect(() => {
    if (!isError) return;
    close();
    router.push('/finance/transactions');
  }, [isError, close, router]);

  return (
    // Stays mounted while loading: the form seeds itself as it goes from closed to open.
    <TransactionFormModal
      open={!!transaction && !!wallets && !!categories}
      onClose={close}
      wallets={wallets ?? []}
      categories={categories ?? []}
      transaction={transaction}
    />
  );
}

/** Mount once, under auth. */
export function EditTransactionHost() {
  const id = useEditTransactionStore((state) => state.id);
  return id ? <EditTransaction key={id} id={id} /> : null;
}
