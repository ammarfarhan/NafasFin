import type {
  AiConfig,
  AiConfigUpdatePayload,
  AiInsight,
  CategoryCreatePayload,
  CategoryItem,
  CategoryKind,
  DashboardSummary,
  Expense,
  ExpenseCreatePayload,
  OcrExtractResponse,
  Subscription,
  SubscriptionCreatePayload,
  SubscriptionSummary,
} from "@/types/nafasfin";

import { authClient } from "@/lib/auth-client";

let cachedToken: { value: string; expiresAt: number } | null = null;

/** Ambil JWT Better Auth (di-cache sebentar) untuk dikirim ke FastAPI. */
let pendingToken: Promise<string | null> | null = null;

async function getAuthToken(forceRefresh = false): Promise<string | null> {
  if (!forceRefresh && cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.value;
  }
  // Gabungkan permintaan token yang bersamaan (mis. 3 fetch paralel saat load awal)
  if (!pendingToken) {
    pendingToken = (async () => {
      try {
        const { data } = await authClient.token();
        if (!data?.token) {
          cachedToken = null;
          return null;
        }
        cachedToken = { value: data.token, expiresAt: Date.now() + 5 * 60 * 1000 };
        return data.token;
      } finally {
        pendingToken = null;
      }
    })();
  }
  return pendingToken;
}

export function clearAuthToken() {
  cachedToken = null;
  pendingToken = null;
}

async function authedFetch(path: string, init?: RequestInit): Promise<Response> {
  const send = async (forceRefresh: boolean) => {
    const token = await getAuthToken(forceRefresh);
    const headers = new Headers(init?.headers);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(path, { ...init, headers, cache: "no-store" });
  };
  let res = await send(false);
  if (res.status === 401) {
    res = await send(true);
    if (res.status === 401 && typeof window !== "undefined") {
      window.location.href = "/login";
    }
  }
  return res;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authedFetch(path, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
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
  return new Intl.DateTimeFormat("en-GB", {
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
    const res = await authedFetch("/api/receipts/sample");
    if (!res.ok) throw new Error("Failed to load sample receipt.");
    const blob = await res.blob();
    return new File([blob], "sample-receipt.png", { type: "image/png" });
  },

  resetDemoData: () =>
    request<DashboardSummary>("/api/demo/reset", { method: "POST" }),

  listCategories: (kind?: CategoryKind) =>
    request<CategoryItem[]>(`/api/categories${kind ? `?kind=${kind}` : ""}`),

  createCategory: (payload: CategoryCreatePayload) =>
    request<CategoryItem>("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: number, payload: { name?: string; color?: string }) =>
    request<CategoryItem>(`/api/categories/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: number) =>
    request<void>(`/api/categories/${id}`, { method: "DELETE" }),

  getAiConfig: () => request<AiConfig>("/api/insights/config"),

  updateAiConfig: (payload: AiConfigUpdatePayload) =>
    request<AiConfig>("/api/insights/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  analyzeInsights: (focus: string) =>
    request<AiInsight>("/api/insights/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ focus }),
    }),
};
