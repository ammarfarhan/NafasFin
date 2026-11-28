import type {
  DashboardSummary,
  Expense,
  ExpenseCreatePayload,
  OcrExtractResponse,
  Subscription,
  SubscriptionCreatePayload,
  SubscriptionSummary,
} from "@/types/nafasfin";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Permintaan gagal (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.detail) {
        message = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export function formatRupiah(amount: number): string {
  const isNegative = amount < 0;
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
  return isNegative ? `-${formatted}` : formatted;
}

export function formatDateId(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export const api = {
  getDashboard: () => request<DashboardSummary>("/api/dashboard"),

  updateBudgetSettings: (monthly_budget: number, daily_budget: number) =>
    request("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monthly_budget, daily_budget }),
    }),

  listExpenses: (category?: string, search?: string) => {
    const params = new URLSearchParams();
    if (category && category !== "Semua") params.set("category", category);
    if (search?.trim()) params.set("search", search.trim());
    const qs = params.toString();
    return request<Expense[]>(`/api/expenses${qs ? `?${qs}` : ""}`);
  },

  createExpense: (payload: ExpenseCreatePayload) =>
    request<Expense>("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateExpense: (id: number, payload: Partial<ExpenseCreatePayload>) =>
    request<Expense>(`/api/expenses/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteExpense: (id: number) =>
    request<void>(`/api/expenses/${id}`, { method: "DELETE" }),

  listSubscriptions: () => request<SubscriptionSummary>("/api/subscriptions"),

  createSubscription: (payload: SubscriptionCreatePayload) =>
    request<Subscription>("/api/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateSubscription: (
    id: number,
    payload: Partial<SubscriptionCreatePayload> & { active?: boolean }
  ) =>
    request<Subscription>(`/api/subscriptions/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteSubscription: (id: number) =>
    request<void>(`/api/subscriptions/${id}`, { method: "DELETE" }),

  scanReceipt: async (file: File): Promise<OcrExtractResponse> => {
    const formData = new FormData();
    formData.append("file", file);
    return request<OcrExtractResponse>("/api/receipts/scan", {
      method: "POST",
      body: formData,
    });
  },

  fetchSampleReceiptFile: async (): Promise<File> => {
    const res = await fetch("/api/receipts/sample", { cache: "no-store" });
    if (!res.ok) throw new Error("Gagal mengunduh contoh struk.");
    const blob = await res.blob();
    return new File([blob], "contoh-struk-kopi-kenangan.png", { type: "image/png" });
  },

  resetDemoData: () =>
    request<DashboardSummary>("/api/demo/reset", { method: "POST" }),
};
