"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  Info,
  LayoutDashboard,
  Loader2,
  Receipt,
  RefreshCw,
  Wind,
} from "lucide-react";
import { api } from "@/lib/api";
import type { DashboardSummary, Expense, SubscriptionSummary } from "@/types/nafasfin";
import { DailyTrackerView } from "./DailyTrackerView";
import { DashboardView } from "./DashboardView";
import { SubscriptionVaultView } from "./SubscriptionVaultView";

type TabKey = "dashboard" | "tracker" | "subscriptions";

export function NafasFinApp() {
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  const handleTabChange = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const notify = useCallback((message: string, tone: "success" | "error" = "success") => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4500);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      setError(null);
      const [dashData, expenseList, subSummary] = await Promise.all([
        api.getDashboard(),
        api.listExpenses(),
        api.listSubscriptions(),
      ]);
      setDashboard(dashData);
      setExpenses(expenseList);
      setSubscriptions(subSummary);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke backend FastAPI NafasFin."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  async function handleUpdateBudget(monthly: number, daily: number) {
    await api.updateBudgetSettings(monthly, daily);
    await loadAllData();
    notify("Batas anggaran harian dan bulanan berhasil diperbarui.");
  }

  async function handleDeleteExpense(id: number) {
    await api.deleteExpense(id);
    await loadAllData();
    notify("Transaksi dihapus dan dashboard diperbarui.");
  }

  async function handleResetDemo() {
    setLoading(true);
    try {
      await api.resetDemoData();
      await loadAllData();
      notify("Data simulasi NafasFin berhasil dipulihkan.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Gagal reset data simulasi.", "error");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-emerald-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                <Wind className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                  Nafas<span className="text-emerald-600">Fin</span>
                </h1>
                <p className="text-xs text-slate-500">
                  Bikin dompet lebih lega, kelola keuangan tanpa sesak.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Pillar Navigation Tabs */}
            <nav className="flex flex-wrap gap-1.5 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleTabChange("dashboard")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "dashboard"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("tracker")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "tracker"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Receipt className="h-4 w-4" />
                Daily Tracker &amp; OCR
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("subscriptions")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeTab === "subscriptions"
                    ? "bg-white text-emerald-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <CalendarClock className="h-4 w-4" />
                Subscription Vault
                {subscriptions && subscriptions.due_soon_count > 0 && (
                  <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                    {subscriptions.due_soon_count}
                  </span>
                )}
              </button>
            </nav>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Pulihkan data simulasi awal"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Data Simulasi
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${
              toast.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-emerald-200 bg-emerald-900 text-white"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {loading && !dashboard ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
            <p className="text-sm font-medium">Memuat data kesadaran finansial NafasFin...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
            <h2 className="text-base font-bold">Gagal Terhubung ke Backend</h2>
            <p className="mt-1 text-sm">{error}</p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadAllData();
              }}
              className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Coba Lagi
            </button>
          </div>
        ) : (
          <>
            {activeTab === "dashboard" && dashboard && (
              <DashboardView
                data={dashboard}
                onUpdateBudget={handleUpdateBudget}
                onNavigate={handleTabChange}
              />
            )}
            {activeTab === "tracker" && (
              <DailyTrackerView
                expenses={expenses}
                onExpenseCreated={loadAllData}
                onExpenseDeleted={handleDeleteExpense}
                onNotify={notify}
              />
            )}
            {activeTab === "subscriptions" && subscriptions && (
              <SubscriptionVaultView
                summary={subscriptions}
                onRefresh={loadAllData}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {/* Footer: Ethics Disclaimer & Team Info (Proposal Section A, B, I) */}
      <footer className="mt-10 border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 text-xs text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
            <p>
              Hasil ekstraksi OCR maupun ringkasan analisis merupakan alat bantu pencatatan yang
              wajib diverifikasi pengguna, bukan saran keuangan profesional. Foto struk tidak
              disimpan ke database.
            </p>
          </div>
          <p className="shrink-0 font-medium text-slate-600">
            Kelompok 2 • IF701 • Informatika PJJ S1 — Universitas Siber Asia
          </p>
        </div>
      </footer>
    </div>
  );
}
