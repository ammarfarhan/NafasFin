"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Pencil,
  Receipt,
  Sparkles,
  TrendingUp,
  Wallet,
  Wind,
} from "lucide-react";
import { formatDateId, formatRupiah } from "@/lib/api";
import type { DashboardSummary } from "@/types/nafasfin";

interface DashboardViewProps {
  data: DashboardSummary;
  onUpdateBudget: (monthly: number, daily: number) => Promise<void>;
  onNavigate: (tab: "dashboard" | "tracker" | "subscriptions") => void;
}

const HEALTH_META = {
  lega: {
    label: "Dompet Lega",
    desc: "Pengeluaran harian dan bulananmu masih terkendali dengan ruang napas yang nyaman.",
    badgeClass: "bg-green-500/15 text-green-700 border-green-500/30 dark:text-green-300",
    barClass: "bg-violet-500",
    ringClass: "border-[#e9e9ef] bg-white dark:border-zinc-600 dark:bg-zinc-800",
    icon: Wind,
  },
  waspada: {
    label: "Mulai Waspada",
    desc: "Anggaran sudah terpakai lebih dari 70%. Rem jajan kecil dan cek langganan rutin.",
    badgeClass: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
    barClass: "bg-amber-500",
    ringClass: "border-amber-300/70 bg-amber-50/30 dark:border-amber-500/40 dark:bg-zinc-800",
    icon: AlertTriangle,
  },
  sesak: {
    label: "Anggaran Sesak",
    desc: "Pengeluaran mendekati atau melewati batas anggaran! Prioritaskan kebutuhan pokok.",
    badgeClass: "bg-red-500/15 text-red-600 border-red-500/30 dark:text-red-300",
    barClass: "bg-red-500",
    ringClass: "border-red-300/70 bg-red-50/30 dark:border-red-500/40 dark:bg-zinc-800",
    icon: AlertTriangle,
  },
} as const;

export function DashboardView({
  data,
  onUpdateBudget,
  onNavigate,
}: DashboardViewProps) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [monthlyInput, setMonthlyInput] = useState(String(data.monthly_budget));
  const [dailyInput, setDailyInput] = useState(String(data.daily_budget));
  const [savingBudget, setSavingBudget] = useState(false);

  const health = HEALTH_META[data.budget_health];
  const HealthIcon = health.icon;

  const maxTrend = Math.max(...data.daily_trend.map((d) => d.total), data.daily_budget, 1);

  async function handleSaveBudget(e: React.FormEvent) {
    e.preventDefault();
    const monthly = Number(monthlyInput);
    const daily = Number(dailyInput);
    if (!Number.isFinite(monthly) || monthly <= 0 || !Number.isFinite(daily) || daily <= 0) {
      return;
    }
    setSavingBudget(true);
    try {
      await onUpdateBudget(Math.round(monthly), Math.round(daily));
      setEditingBudget(false);
    } finally {
      setSavingBudget(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      {/* Budget Breath Hero Card */}
      <section className={`rounded-[0.35rem] border p-6 ${health.ringClass}`}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${health.badgeClass}`}
              >
                <HealthIcon className="h-3.5 w-3.5" />
                Status: {health.label}
              </span>
              <span className="text-xs font-medium text-slate-500 dark:text-gray-300">
                Indikator Kesadaran Finansial Real-time
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-gray-100 sm:text-3xl">
              Sisa Anggaran Bulan Ini:{" "}
              <span
                className={`font-mono tabular-nums ${
                  data.remaining_month < 0 ? "text-red-600 dark:text-red-400" : "text-violet-600 dark:text-violet-300"
                }`}
              >
                {formatRupiah(data.remaining_month)}
              </span>
            </h2>
            <p className="max-w-2xl text-sm text-slate-500 dark:text-gray-300">{health.desc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMonthlyInput(String(data.monthly_budget));
                setDailyInput(String(data.daily_budget));
                setEditingBudget((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 minia-btn-secondary px-4 py-2.5"
            >
              <Pencil className="h-4 w-4 text-slate-500 dark:text-gray-300" />
              Atur Batas Anggaran
            </button>
            <button
              type="button"
              onClick={() => onNavigate("tracker")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-violet-200 transition hover:bg-violet-600 dark:shadow-none"
            >
              <Receipt className="h-4 w-4" />
              Catat / Scan Struk
            </button>
          </div>
        </div>

        {/* Inline Budget Editor */}
        {editingBudget && (
          <form
            onSubmit={handleSaveBudget}
            className="mt-5 grid gap-4 rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-[#fbfaff] p-4 dark:border-zinc-600 dark:bg-zinc-700/60 sm:grid-cols-3 sm:items-end"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-gray-300">
                Batas Anggaran Bulanan (Rp)
              </label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                className="w-full rounded-lg border border-[#e9e9ef] bg-white px-3 py-2 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-800 text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500 dark:text-gray-300">
                Batas Anggaran Harian (Rp)
              </label>
              <input
                type="number"
                min={5000}
                step={5000}
                value={dailyInput}
                onChange={(e) => setDailyInput(e.target.value)}
                className="w-full rounded-lg border border-[#e9e9ef] bg-white px-3 py-2 font-mono text-sm dark:border-zinc-600 dark:bg-zinc-800 text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                required
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingBudget}
                className="flex-1 rounded-lg bg-violet-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-violet-600 disabled:opacity-50"
              >
                {savingBudget ? "Menyimpan..." : "Simpan Batas"}
              </button>
              <button
                type="button"
                onClick={() => setEditingBudget(false)}
                className="rounded-lg border border-[#e9e9ef] dark:border-zinc-600 px-3 py-2 text-sm font-medium text-slate-500 dark:text-gray-300 hover:bg-[#fbfaff] dark:bg-zinc-700/40"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {/* Dual Progress Bars */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-[0.35rem] border border-[#e9e9ef] bg-[#fbfaff] p-4 dark:border-zinc-600 dark:bg-zinc-700/50">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-gray-300">
              <span>Pemakaian Anggaran Hari Ini</span>
              <span className="font-mono tabular-nums text-slate-800 dark:text-gray-100">
                {data.today_usage_percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Pemakaian anggaran hari ini"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(Math.round(data.today_usage_percent), 100)}
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-600"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  data.today_usage_percent >= 100
                    ? "bg-red-500"
                    : data.today_usage_percent >= 75
                      ? "bg-amber-500"
                      : "bg-violet-500"
                }`}
                style={{ width: `${Math.min(data.today_usage_percent, 100)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-500 dark:text-gray-300">
              <span>
                Terpakai:{" "}
                <strong className="font-mono text-slate-800 dark:text-gray-100">
                  {formatRupiah(data.spent_today)}
                </strong>
              </span>
              <span>
                Batas:{" "}
                <strong className="font-mono text-slate-800 dark:text-gray-100">
                  {formatRupiah(data.daily_budget)}
                </strong>
              </span>
            </div>
          </div>

          <div className="rounded-[0.35rem] border border-[#e9e9ef] bg-[#fbfaff] p-4 dark:border-zinc-600 dark:bg-zinc-700/50">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-gray-300">
              <span>Pemakaian Anggaran Bulan Ini</span>
              <span className="font-mono tabular-nums text-slate-800 dark:text-gray-100">
                {data.month_usage_percent}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Pemakaian anggaran bulan ini"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(Math.round(data.month_usage_percent), 100)}
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-600"
            >
              <div
                className={`h-full rounded-full transition-all duration-500 ${health.barClass}`}
                style={{ width: `${Math.min(data.month_usage_percent, 100)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-500 dark:text-gray-300">
              <span>
                Terpakai:{" "}
                <strong className="font-mono text-slate-800 dark:text-gray-100">
                  {formatRupiah(data.spent_this_month)}
                </strong>
              </span>
              <span>
                Batas:{" "}
                <strong className="font-mono text-slate-800 dark:text-gray-100">
                  {formatRupiah(data.monthly_budget)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="minia-card minia-card-body">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
              Keluar Hari Ini
            </span>
            <Wallet className="h-4 w-4 text-violet-500 dark:text-violet-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-800 dark:text-gray-100">
            {formatRupiah(data.spent_today)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
            Sisa jatah harian:{" "}
            <span
              className={`font-mono font-semibold ${
                data.remaining_today < 0 ? "text-red-600 dark:text-red-400" : "text-violet-600 dark:text-violet-300"
              }`}
            >
              {formatRupiah(data.remaining_today)}
            </span>
          </p>
        </div>

        <div className="minia-card minia-card-body">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
              Total Bulan Ini
            </span>
            <TrendingUp className="h-4 w-4 text-sky-500 dark:text-sky-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-800 dark:text-gray-100">
            {formatRupiah(data.spent_this_month)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
            Dari batas {formatRupiah(data.monthly_budget)}
          </p>
        </div>

        <div className="minia-card minia-card-body">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
              Langganan / Bulan
            </span>
            <CalendarClock className="h-4 w-4 text-violet-500 dark:text-violet-300" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-800 dark:text-gray-100">
            {formatRupiah(data.monthly_subscription_total)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
            {data.active_subscriptions_count} layanan aktif berulang
          </p>
        </div>

        <div className="minia-card minia-card-body">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
              Bocor Halus / Tahun
            </span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-800 dark:text-gray-100">
            {formatRupiah(data.annual_subscription_total)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("subscriptions")}
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-violet-600 dark:text-violet-300 hover:text-violet-600 dark:text-violet-300"
          >
            Audit langganan <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </section>

      {/* Trend & Category Charts */}
      <section className="grid gap-6 lg:grid-cols-5">
        {/* 7-Day Spend Trend */}
        <div className="minia-card minia-card-body lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-gray-100">
                Tren Pengeluaran 7 Hari Terakhir
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-300">
                Garis putus-putus menandakan batas harian ({formatRupiah(data.daily_budget)})
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Grafik batang pengeluaran 7 hari terakhir"
            className="relative mt-6 flex h-52 items-end gap-2 border-b border-[#e9e9ef] dark:border-zinc-600 pb-2 sm:gap-4"
          >
            {/* Daily Budget Reference Line */}
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-400"
              style={{
                bottom: `${Math.min((data.daily_budget / maxTrend) * 100, 96)}%`,
              }}
            >
              <span className="absolute -top-5 right-0 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-amber-700">
                Batas {formatRupiah(data.daily_budget)}
              </span>
            </div>

            {data.daily_trend.map((point) => {
              const heightPct = point.total > 0 ? Math.max((point.total / maxTrend) * 100, 6) : 3;
              const overDaily = point.total > data.daily_budget;
              return (
                <div
                  key={point.date}
                  tabIndex={0}
                  role="img"
                  aria-label={`${point.label}: ${formatRupiah(point.total)}${overDaily ? ", melebihi batas harian" : ""}`}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end rounded-md focus-visible:bg-violet-50 dark:focus-visible:bg-violet-500/15"
                >
                  <div className="pointer-events-none absolute -top-7 z-10 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 font-mono text-xs text-white shadow group-hover:block group-focus-visible:block">
                    {formatRupiah(point.total)}
                  </div>
                  <div
                    className={`w-full max-w-[44px] rounded-t-lg transition-all duration-300 ${
                      point.total === 0
                        ? "bg-slate-100 dark:bg-zinc-600"
                        : overDaily
                          ? "bg-red-400 group-hover:bg-red-500"
                          : "bg-violet-500 group-hover:bg-violet-600"
                    }`}
                    style={{ height: `${heightPct}%` }}
                    aria-hidden="true"
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2 sm:gap-4">
            {data.daily_trend.map((point) => (
              <div
                key={point.date}
                className="flex-1 text-center text-xs font-medium text-slate-500 dark:text-gray-300"
              >
                {point.label}
              </div>
            ))}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="minia-card minia-card-body lg:col-span-2">
          <h3 className="text-base font-bold text-slate-800 dark:text-gray-100">Pos Pengeluaran Bulan Ini</h3>
          <p className="text-xs text-slate-500 dark:text-gray-300">
            Deteksi kebocoran kecil harian berdasarkan kategori
          </p>

          <div className="mt-5 space-y-4">
            {data.category_breakdown.length === 0 ? (
              <p className="rounded-xl bg-[#fbfaff] dark:bg-zinc-700/40 p-4 text-center text-sm text-slate-500 dark:text-gray-300">
                Belum ada pengeluaran tercatat bulan ini.
              </p>
            ) : (
              data.category_breakdown.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-gray-200">{cat.category}</span>
                    <span className="font-mono tabular-nums text-slate-800 dark:text-gray-100">
                      {formatRupiah(cat.total)} ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-600">
                    <div
                      className="h-full rounded-full bg-violet-500"
                      style={{ width: `${Math.min(cat.percentage, 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Upcoming Subscriptions + Recent Expenses */}
      <section className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Subscriptions */}
        <div className="minia-card minia-card-body">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-gray-100">
                Tagihan Langganan Terdekat
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-300">Jatuh tempo dalam 7 hari ke depan</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("subscriptions")}
              className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-violet-600 dark:text-violet-300 hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          {data.upcoming_subscriptions.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-300">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-violet-500 dark:text-violet-300" />
              <span>Tidak ada tagihan langganan yang jatuh tempo dalam 7 hari ke depan.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {data.upcoming_subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-[#fbfaff] dark:bg-zinc-700/50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-gray-100">{sub.name}</p>
                    <p className="text-xs text-slate-500 dark:text-gray-300">
                      Jatuh tempo: {formatDateId(sub.next_due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-slate-800 dark:text-gray-100">
                      {formatRupiah(sub.cost)}
                    </p>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${
                        sub.days_until_due <= 2
                          ? "bg-red-500/15 text-red-700 dark:text-red-300"
                          : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {sub.days_until_due <= 0
                        ? "Hari ini / Lewat"
                        : `${sub.days_until_due} hari lagi`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Expenses */}
        <div className="minia-card minia-card-body">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800 dark:text-gray-100">Transaksi Harian Terbaru</h3>
              <p className="text-xs text-slate-500 dark:text-gray-300">Pengeluaran terbaru yang tercatat</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("tracker")}
              className="inline-flex min-h-[44px] items-center px-1 text-xs font-semibold text-violet-600 dark:text-violet-300 hover:underline"
            >
              Kelola Riwayat
            </button>
          </div>

          {data.recent_expenses.length === 0 ? (
            <p className="rounded-xl bg-[#fbfaff] dark:bg-zinc-700/40 p-4 text-center text-sm text-slate-500 dark:text-gray-300">
              Belum ada transaksi tercatat.
            </p>
          ) : (
            <div className="divide-y divide-[#e9e9ef] dark:divide-zinc-600">
              {data.recent_expenses.map((exp) => (
                <div key={exp.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-800 dark:text-gray-100">
                        {exp.merchant}
                      </p>
                      {exp.source === "ocr" && (
                        <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-500/30 dark:text-sky-300">
                          OCR Struk
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-gray-300">
                      {exp.category} • {formatDateId(exp.expense_date)}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-bold tabular-nums text-slate-800 dark:text-gray-100">
                    -{formatRupiah(exp.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
