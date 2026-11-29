"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  ChevronRight,
  Info,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Tags,
  Wind,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { api, clearAuthToken } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import type { CategoryItem, DashboardSummary, Expense, SubscriptionSummary } from "@/types/nafasfin";
import { CategoriesView } from "./CategoriesView";
import { DailyTrackerView } from "./DailyTrackerView";
import { DashboardView } from "./DashboardView";
import { InsightsView } from "./InsightsView";
import { SubscriptionVaultView } from "./SubscriptionVaultView";

type TabKey = "dashboard" | "tracker" | "subscriptions" | "categories" | "insights";

const TAB_META: Record<TabKey, { label: string; title: string }> = {
  dashboard: { label: "Dashboard", title: "Dashboard" },
  tracker: { label: "Daily Tracker & OCR", title: "Daily Tracker & OCR" },
  subscriptions: { label: "Subscription Vault", title: "Subscription Vault" },
  categories: { label: "Categories", title: "Categories" },
  insights: { label: "AI Insights", title: "AI Insights" },
};

export function NafasFinApp() {
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const [activeTab, setActiveTab] = useState<TabKey>("dashboard");
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionSummary | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "error" } | null>(null);

  // Minia layout states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("nafasfin-theme");
    const isDark = savedTheme === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleTheme = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("nafasfin-theme", next ? "dark" : "light");
      return next;
    });
  }, []);

  const handleTabChange = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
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
      const [dashData, expenseList, subSummary, catList] = await Promise.all([
        api.getDashboard(),
        api.listExpenses(),
        api.listSubscriptions(),
        api.listCategories(),
      ]);
      setDashboard(dashData);
      setExpenses(expenseList);
      setSubscriptions(subSummary);
      setCategories(catList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the NafasFin backend API."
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
    notify("Daily and monthly budget limits updated.");
  }

  async function handleDeleteExpense(id: number) {
    await api.deleteExpense(id);
    await loadAllData();
    notify("Expense deleted and dashboard updated.");
  }

  async function handleLogout() {
    await authClient.signOut();
    clearAuthToken();
    router.replace("/login");
    router.refresh();
  }

  async function handleResetDemo() {
    setLoading(true);
    try {
      await api.resetDemoData();
      await loadAllData();
      notify("Demo data restored.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to reset demo data.", "error");
      setLoading(false);
    }
  }

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    handleTabChange("tracker");
  }

  const userName = session?.user?.name || session?.user?.email || "Pengguna";
  const userInitial = userName.charAt(0).toUpperCase();
  const expenseCategories = categories.filter((c) => c.kind === "expense");
  const subscriptionCategories = categories.filter((c) => c.kind === "subscription");
  const expenseCategoryColors = Object.fromEntries(
    expenseCategories.map((c) => [c.name, c.color])
  );
  const subCategoryColors = Object.fromEntries(
    subscriptionCategories.map((c) => [c.name, c.color])
  );

  return (
    <div className="min-h-screen bg-white text-slate-800 dark:bg-zinc-700 dark:text-gray-100">
      <a
        href="#konten"
        className="sr-only z-50 rounded bg-violet-500 px-3 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to main content
      </a>

      {/* ========== Topbar (Minia style) ========== */}
      <header className="fixed left-0 right-0 top-0 z-30 flex h-[70px] items-center bg-white dark:bg-zinc-800">
        {/* Brand Box */}
        <div
          className={`flex h-[70px] shrink-0 items-center justify-between border-b border-r border-[#e9e9ef] bg-[#fbfaff] px-4 transition-all duration-200 dark:border-zinc-700 dark:bg-zinc-800 ${
            sidebarCollapsed ? "lg:w-[70px] lg:justify-center lg:px-2" : "lg:w-[250px] lg:px-6"
          }`}
        >
          <button
            type="button"
            onClick={() => handleTabChange("dashboard")}
            className="flex items-center gap-2.5 text-left"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500 text-white shadow-sm shadow-violet-200 dark:shadow-none">
              <Wind className="h-4 w-4" aria-hidden="true" />
            </span>
            {!sidebarCollapsed && (
              <span className="hidden text-lg font-bold tracking-tight text-slate-800 dark:text-white lg:inline">
                Nafas<span className="text-violet-500">Fin</span>
              </span>
            )}
          </button>
        </div>

        {/* Topbar Main Bar */}
        <div className="flex h-[70px] flex-1 items-center justify-between border-b border-[#e9e9ef] px-4 dark:border-zinc-600 sm:px-6">
          <div className="flex items-center gap-3">
            {/* Desktop sidebar toggle */}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden h-10 w-10 items-center justify-center rounded text-slate-700 transition hover:bg-slate-100 dark:text-gray-200 dark:hover:bg-zinc-700 lg:inline-flex"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Mobile drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded text-slate-700 transition hover:bg-slate-100 dark:text-gray-200 dark:hover:bg-zinc-700 lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            {/* Quick Search Box */}
            <form onSubmit={handleQuickSearch} className="hidden xl:block">
              <div className="relative">
                <input
                  type="text"
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Search expenses..."
                  aria-label="Search expenses"
                  className="h-[38px] w-56 rounded border-0 bg-[#f8f9fa] pl-4 pr-11 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-violet-500/40 dark:bg-[#363a38] dark:text-gray-100 dark:placeholder:text-gray-300"
                />
                <button
                  type="submit"
                  aria-label="Search in Daily Tracker"
                  className="absolute right-1 top-1 flex h-[30px] w-8 items-center justify-center rounded bg-violet-500 text-white shadow-sm shadow-violet-200 transition hover:bg-violet-600 dark:shadow-none"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Dark/Light Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              title={darkMode ? "Light Mode" : "Dark Mode"}
              className="inline-flex h-10 w-10 items-center justify-center rounded text-slate-600 transition hover:bg-slate-100 dark:text-gray-100 dark:hover:bg-zinc-700"
            >
              {darkMode ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            {/* Reset Demo Data */}
            <button
              type="button"
              onClick={handleResetDemo}
              title="Restore initial demo data"
              className="minia-btn-secondary px-2.5 py-1.5 text-xs sm:px-3"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Demo Data</span>
            </button>

            {/* User Profile Pill */}
            <div className="flex items-center gap-2.5 border-l border-[#e9e9ef] pl-3 dark:border-zinc-600">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-500 text-xs font-semibold text-white">
                {userInitial}
              </div>
              <span className="hidden max-w-[9rem] truncate text-sm font-medium text-slate-700 dark:text-gray-100 md:inline">
                {userName}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex h-9 items-center gap-1.5 rounded px-2.5 text-xs font-medium text-slate-600 transition hover:bg-red-50 hover:text-red-600 dark:text-gray-200 dark:hover:bg-red-500/10 dark:hover:text-red-400"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ========== Left Sidebar (Minia vertical-menu) ========== */}
      <aside
        aria-label="Navigasi utama"
        className={`fixed bottom-0 left-0 top-[70px] z-20 flex flex-col justify-between border-r border-[#e9e9ef] bg-[#fbfaff] transition-all duration-200 dark:border-zinc-700 dark:bg-zinc-800 ${
          sidebarCollapsed ? "lg:w-[70px]" : "lg:w-[250px]"
        } ${mobileMenuOpen ? "w-[250px] translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <nav className="overflow-y-auto px-2 py-4">
          {!sidebarCollapsed && (
            <p className="px-4 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-gray-400">
              Menu
            </p>
          )}
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                onClick={() => handleTabChange("dashboard")}
                aria-current={activeTab === "dashboard" ? "page" : undefined}
                title="Dashboard"
                className={`flex w-full items-center gap-3 rounded px-4 py-2.5 text-sm font-medium transition-colors ${
                  sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
                } ${
                  activeTab === "dashboard"
                    ? "bg-violet-50 text-violet-600 dark:bg-zinc-700/70 dark:text-white"
                    : "text-slate-700 hover:text-violet-500 dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>Dashboard</span>}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => handleTabChange("tracker")}
                aria-current={activeTab === "tracker" ? "page" : undefined}
                title="Daily Tracker & OCR"
                className={`flex w-full items-center gap-3 rounded px-4 py-2.5 text-sm font-medium transition-colors ${
                  sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
                } ${
                  activeTab === "tracker"
                    ? "bg-violet-50 text-violet-600 dark:bg-zinc-700/70 dark:text-white"
                    : "text-slate-700 hover:text-violet-500 dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <Receipt className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>Daily Tracker &amp; OCR</span>}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => handleTabChange("subscriptions")}
                aria-current={activeTab === "subscriptions" ? "page" : undefined}
                title="Subscription Vault"
                className={`flex w-full items-center justify-between rounded px-4 py-2.5 text-sm font-medium transition-colors ${
                  sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
                } ${
                  activeTab === "subscriptions"
                    ? "bg-violet-50 text-violet-600 dark:bg-zinc-700/70 dark:text-white"
                    : "text-slate-700 hover:text-violet-500 dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {!sidebarCollapsed && <span>Subscription Vault</span>}
                </span>
                {!sidebarCollapsed && subscriptions && subscriptions.due_soon_count > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-500 dark:bg-red-500/20 dark:text-red-300">
                    {subscriptions.due_soon_count}
                  </span>
                )}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => handleTabChange("categories")}
                aria-current={activeTab === "categories" ? "page" : undefined}
                title="Categories"
                className={`flex w-full items-center gap-3 rounded px-4 py-2.5 text-sm font-medium transition-colors ${
                  sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
                } ${
                  activeTab === "categories"
                    ? "bg-violet-50 text-violet-600 dark:bg-zinc-700/70 dark:text-white"
                    : "text-slate-700 hover:text-violet-500 dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <Tags className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>Categories</span>}
              </button>
            </li>

            <li>
              <button
                type="button"
                onClick={() => handleTabChange("insights")}
                aria-current={activeTab === "insights" ? "page" : undefined}
                title="AI Insights"
                className={`flex w-full items-center gap-3 rounded px-4 py-2.5 text-sm font-medium transition-colors ${
                  sidebarCollapsed ? "lg:justify-center lg:px-2" : ""
                } ${
                  activeTab === "insights"
                    ? "bg-violet-50 text-violet-600 dark:bg-zinc-700/70 dark:text-white"
                    : "text-slate-700 hover:text-violet-500 dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!sidebarCollapsed && <span>AI Insights</span>}
              </button>
            </li>
          </ul>
        </nav>

        {/* Minia Sidebar Info Card */}
        {!sidebarCollapsed && (
          <div className="m-4 hidden rounded bg-violet-50/70 p-4 text-center dark:bg-zinc-700/50 lg:block">
            <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-violet-500/15 text-violet-500 dark:text-violet-300">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h5 className="text-sm font-semibold text-violet-600 dark:text-violet-300">
              Zero-Storage OCR
            </h5>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-gray-300">
              Receipt images are processed in memory and never saved to disk or database.
            </p>
          </div>
        )}
      </aside>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm" role="status" aria-live="polite">
          <div
            className={`rounded border px-4 py-3 text-sm font-medium shadow-lg ${
              toast.tone === "error"
                ? "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-zinc-800 dark:text-red-300"
                : "border-green-200 bg-green-600 text-white dark:border-green-500/30"
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      {/* ========== Main Content (Minia main-content + page-content) ========== */}
      <div
        className={`flex min-h-screen flex-col pt-[70px] transition-all duration-200 ${
          sidebarCollapsed ? "lg:ml-[70px]" : "lg:ml-[250px]"
        }`}
      >
        <main id="konten" className="flex-1 px-4 py-6 sm:px-6">
          {/* Minia Page Title & Breadcrumb */}
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="text-lg font-semibold text-slate-800 dark:text-gray-100">
              {TAB_META[activeTab].title}
            </h1>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
              <button
                type="button"
                onClick={() => handleTabChange("dashboard")}
                className="text-slate-700 hover:text-violet-500 dark:text-gray-200"
              >
                NafasFin
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span className="font-medium text-slate-500 dark:text-gray-300">
                {TAB_META[activeTab].label}
              </span>
            </nav>
          </div>

          {loading && !dashboard ? (
            <div className="flex flex-col items-center justify-center gap-3 py-24 text-slate-500 dark:text-gray-300">
              <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
              <p className="text-sm font-medium">Loading your financial overview...</p>
            </div>
          ) : error ? (
            <div className="minia-card border-red-200 bg-red-50 p-6 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
              <h2 className="text-base font-bold">Connection Error</h2>
              <p className="mt-1 text-sm">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  void loadAllData();
                }}
                className="mt-4 rounded bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Retry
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
                  categories={expenseCategories.map((c) => c.name)}
                  categoryColors={expenseCategoryColors}
                  onExpenseCreated={loadAllData}
                  onExpenseDeleted={handleDeleteExpense}
                  onNotify={notify}
                />
              )}
              {activeTab === "subscriptions" && subscriptions && (
                <SubscriptionVaultView
                  summary={subscriptions}
                  categories={subscriptionCategories.map((c) => c.name)}
                  categoryColors={subCategoryColors}
                  onRefresh={loadAllData}
                  onNotify={notify}
                />
              )}
              {activeTab === "categories" && (
                <CategoriesView
                  categories={categories}
                  onRefresh={loadAllData}
                  onNotify={notify}
                />
              )}
              {activeTab === "insights" && <InsightsView onNotify={notify} />}
            </>
          )}
        </main>

        {/* Minia Footer */}
        <footer className="border-t border-[#e9e9ef] bg-white px-4 py-4 dark:border-zinc-600 dark:bg-zinc-800 sm:px-6">
          <div className="flex flex-col gap-2 text-xs text-slate-500 dark:text-gray-300 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-2">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" aria-hidden="true" />
              <p>
                OCR extractions and budget analytics are helper tools and should be verified before
                saving, not professional financial advice.
              </p>
            </div>
            <p className="shrink-0 font-medium text-slate-600 dark:text-gray-200">
              © {new Date().getFullYear()} NafasFin
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
