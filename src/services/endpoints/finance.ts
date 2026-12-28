import { apiClient } from '@/libs/axios';
import type {
  ApiResponse,
  Wallet,
  CreateWalletPayload,
  UpdateWalletPayload,
  FinanceCategory,
  CategoryDeleteCheck,
  CreateFinanceCategoryPayload,
  UpdateFinanceCategoryPayload,
  Transaction,
  CreateTransactionPayload,
  UpdateTransactionPayload,
  TransactionFilters,
  SepayStatus,
  SepayKeyResult,
  Budget,
  CreateBudgetPayload,
  ImportBudgetsPayload,
  ImportBudgetsResult,
  UpdateBudgetPayload,
  FinanceOverview,
  BalanceForecast,
  GoldPriceResponse,
  GoldAccount,
  UpdateGoldAccountPayload,
  TransactionPreset,
  CreateTransactionPresetPayload,
  UpdateTransactionPresetPayload,
} from '@/types';
import type {
  CreateDebtPayload,
  CreateDebtPaymentPayload,
  Debt,
  UpdateDebtPayload,
} from '@/types/finance';

function toQueryString(filters?: TransactionFilters): string {
  if (!filters) return '';
  const params = new URLSearchParams();
  if (filters.walletId) params.set('walletId', filters.walletId);
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.type) params.set('type', filters.type);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  if (filters.search) params.set('search', filters.search);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export const financeEndpoints = {
  listDebts: () => apiClient.get<ApiResponse<Debt[]>>('/finance/debts'),

  createDebt: (payload: CreateDebtPayload) =>
    apiClient.post<ApiResponse<Debt>>('/finance/debts', payload),

  updateDebt: (id: string, payload: UpdateDebtPayload) =>
    apiClient.patch<ApiResponse<Debt>>(`/finance/debts/${id}`, payload),

  removeDebt: (id: string) => apiClient.delete<ApiResponse<null>>(`/finance/debts/${id}`),

  addDebtPayment: (id: string, payload: CreateDebtPaymentPayload) =>
    apiClient.post<ApiResponse<Debt>>(`/finance/debts/${id}/payments`, payload),

  removeDebtPayment: (id: string, paymentId: string) =>
    apiClient.delete<ApiResponse<Debt>>(`/finance/debts/${id}/payments/${paymentId}`),

  listWallets: () => apiClient.get<ApiResponse<Wallet[]>>('/finance/wallets'),

  createWallet: (payload: CreateWalletPayload) =>
    apiClient.post<ApiResponse<Wallet>>('/finance/wallets', payload),

  updateWallet: (id: string, payload: UpdateWalletPayload) =>
    apiClient.patch<ApiResponse<Wallet>>(`/finance/wallets/${id}`, payload),

  removeWallet: (id: string) => apiClient.delete<ApiResponse<null>>(`/finance/wallets/${id}`),

  listPresets: () => apiClient.get<ApiResponse<TransactionPreset[]>>('/finance/presets'),

  createPreset: (payload: CreateTransactionPresetPayload) =>
    apiClient.post<ApiResponse<TransactionPreset>>('/finance/presets', payload),

  updatePreset: (id: string, payload: UpdateTransactionPresetPayload) =>
    apiClient.patch<ApiResponse<TransactionPreset>>(`/finance/presets/${id}`, payload),

  removePreset: (id: string) => apiClient.delete<ApiResponse<null>>(`/finance/presets/${id}`),

  getSepayStatus: (walletId: string) =>
    apiClient.get<ApiResponse<SepayStatus>>(`/finance/wallets/${walletId}/sepay`),

  generateSepayKey: (walletId: string) =>
    apiClient.patch<ApiResponse<SepayKeyResult>>(`/finance/wallets/${walletId}/sepay`),

  listCategories: (type?: 'income' | 'expense') =>
    apiClient.get<ApiResponse<FinanceCategory[]>>(
      `/finance/categories${type ? `?type=${type}` : ''}`,
    ),

  createCategory: (payload: CreateFinanceCategoryPayload) =>
    apiClient.post<ApiResponse<FinanceCategory>>('/finance/categories', payload),

  updateCategory: (id: string, payload: UpdateFinanceCategoryPayload) =>
    apiClient.patch<ApiResponse<FinanceCategory>>(`/finance/categories/${id}`, payload),

  removeCategory: (id: string) => apiClient.delete<ApiResponse<null>>(`/finance/categories/${id}`),

  checkCategoryDelete: (id: string) =>
    apiClient.delete<ApiResponse<CategoryDeleteCheck>>(`/finance/categories/${id}`, {
      params: { dryRun: true },
    }),

  listTransactions: (filters?: TransactionFilters) =>
    apiClient.get<ApiResponse<Transaction[]>>(`/finance/transactions${toQueryString(filters)}`),

  getTransaction: (id: string) =>
    apiClient.get<ApiResponse<Transaction>>(`/finance/transactions/${id}`),

  createTransaction: (payload: CreateTransactionPayload) =>
    apiClient.post<ApiResponse<Transaction>>('/finance/transactions', payload),

  updateTransaction: (id: string, payload: UpdateTransactionPayload) =>
    apiClient.patch<ApiResponse<Transaction>>(`/finance/transactions/${id}`, payload),

  removeTransaction: (id: string) =>
    apiClient.delete<ApiResponse<null>>(`/finance/transactions/${id}`),

  listBudgets: (month: string) =>
    apiClient.get<ApiResponse<Budget[]>>(`/finance/budgets?month=${month}`),

  createBudget: (payload: CreateBudgetPayload) =>
    apiClient.post<ApiResponse<Budget>>('/finance/budgets', payload),

  updateBudget: (id: string, payload: UpdateBudgetPayload) =>
    apiClient.patch<ApiResponse<Budget>>(`/finance/budgets/${id}`, payload),

  removeBudget: (id: string) => apiClient.delete<ApiResponse<null>>(`/finance/budgets/${id}`),

  importBudgets: (payload: ImportBudgetsPayload) =>
    apiClient.post<ApiResponse<ImportBudgetsResult>>('/finance/budgets/import', payload),

  getForecast: (today: string) =>
    apiClient.get<ApiResponse<BalanceForecast>>(`/finance/forecast?today=${today}`),

  getOverview: (month: string, today: string) =>
    apiClient.get<ApiResponse<FinanceOverview>>(`/finance/overview?month=${month}&today=${today}`),

  getGoldPrice: () => apiClient.get<ApiResponse<GoldPriceResponse>>('/finance/gold/price'),

  getGoldAccount: () => apiClient.get<ApiResponse<GoldAccount>>('/finance/gold/account'),

  updateGoldAccount: (payload: UpdateGoldAccountPayload) =>
    apiClient.patch<ApiResponse<GoldAccount>>('/finance/gold/account', payload),
};
