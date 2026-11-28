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
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    barClass: "bg-emerald-500",
    ringClass: "border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70",
    icon: Wind,
  },
  waspada: {
    label: "Mulai Waspada",
    desc: "Anggaran sudah terpakai lebih dari 70%. Rem jajan kecil dan cek langganan rutin.",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    barClass: "bg-amber-500",
    ringClass: "border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-orange-50/50",
    icon: AlertTriangle,
  },
  sesak: {
    label: "Anggaran Sesak",
    desc: "Pengeluaran mendekati atau melewati batas anggaran! Prioritaskan kebutuhan pokok.",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
    barClass: "bg-rose-500",
    ringClass: "border-rose-200/80 bg-gradient-to-br from-rose-50 via-white to-orange-50/50",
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
    <div className="space-y-6">
      {/* Budget Breath Hero Card */}
      <section className={`rounded-2xl border p-6 shadow-sm ${health.ringClass}`}>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${health.badgeClass}`}
              >
                <HealthIcon className="h-3.5 w-3.5" />
                Status: {health.label}
              </span>
              <span className="text-xs font-medium text-slate-500">
                Indikator Kesadaran Finansial Real-time
              </span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Sisa Anggaran Bulan Ini:{" "}
              <span
                className={`font-mono tabular-nums ${
                  data.remaining_month < 0 ? "text-rose-600" : "text-emerald-700"
                }`}
              >
                {formatRupiah(data.remaining_month)}
              </span>
            </h2>
            <p className="max-w-2xl text-sm text-slate-600">{health.desc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMonthlyInput(String(data.monthly_budget));
                setDailyInput(String(data.daily_budget));
                setEditingBudget((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4 text-slate-500" />
              Atur Batas Anggaran
            </button>
            <button
              type="button"
              onClick={() => onNavigate("tracker")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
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
            className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-white/95 p-4 sm:grid-cols-3 sm:items-end"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Batas Anggaran Bulanan (Rp)
              </label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={monthlyInput}
                onChange={(e) => setMonthlyInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Batas Anggaran Harian (Rp)
              </label>
              <input
                type="number"
                min={5000}
                step={5000}
                value={dailyInput}
                onChange={(e) => setDailyInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                required
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={savingBudget}
                className="flex-1 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {savingBudget ? "Menyimpan..." : "Simpan Batas"}
              </button>
              <button
                type="button"
                onClick={() => setEditingBudget(false)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {/* Dual Progress Bars */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-white/80 bg-white/80 p-4 backdrop-blur-sm">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Pemakaian Anggaran Hari Ini</span>
              <span className="font-mono tabular-nums text-slate-900">
                {data.today_usage_percent}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  data.today_usage_percent >= 100
                    ? "bg-rose-500"
                    : data.today_usage_percent >= 75
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(data.today_usage_percent, 100)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-500">
              <span>
                Terpakai:{" "}
                <strong className="font-mono text-slate-800">
                  {formatRupiah(data.spent_today)}
                </strong>
              </span>
              <span>
                Batas:{" "}
                <strong className="font-mono text-slate-800">
                  {formatRupiah(data.daily_budget)}
                </strong>
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-white/80 bg-white/80 p-4 backdrop-blur-sm">
            <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Pemakaian Anggaran Bulan Ini</span>
              <span className="font-mono tabular-nums text-slate-900">
                {data.month_usage_percent}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${health.barClass}`}
                style={{ width: `${Math.min(data.month_usage_percent, 100)}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-500">
              <span>
                Terpakai:{" "}
                <strong className="font-mono text-slate-800">
                  {formatRupiah(data.spent_this_month)}
                </strong>
              </span>
              <span>
                Batas:{" "}
                <strong className="font-mono text-slate-800">
                  {formatRupiah(data.monthly_budget)}
                </strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Keluar Hari Ini
            </span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatRupiah(data.spent_today)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Sisa jatah harian:{" "}
            <span
              className={`font-mono font-semibold ${
                data.remaining_today < 0 ? "text-rose-600" : "text-emerald-700"
              }`}
            >
              {formatRupiah(data.remaining_today)}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Bulan Ini
            </span>
            <TrendingUp className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatRupiah(data.spent_this_month)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari batas {formatRupiah(data.monthly_budget)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Langganan / Bulan
            </span>
            <CalendarClock className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatRupiah(data.monthly_subscription_total)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.active_subscriptions_count} layanan aktif berulang
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Bocor Halus / Tahun
            </span>
            <Sparkles className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatRupiah(data.annual_subscription_total)}
          </p>
          <button
            type="button"
            onClick={() => onNavigate("subscriptions")}
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
          >
            Audit langganan <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </section>

      {/* Trend & Category Charts */}
      <section className="grid gap-6 lg:grid-cols-5">
        {/* 7-Day Spend Trend */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Tren Pengeluaran 7 Hari Terakhir
              </h3>
              <p className="text-xs text-slate-500">
                Garis putus-putus menandakan batas harian ({formatRupiah(data.daily_budget)})
              </p>
            </div>
          </div>

          <div className="relative mt-6 flex h-52 items-end gap-2 border-b border-slate-200 pb-2 sm:gap-4">
            {/* Daily Budget Reference Line */}
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-400"
              style={{
                bottom: `${Math.min((data.daily_budget / maxTrend) * 100, 96)}%`,
              }}
            >
              <span className="absolute -top-5 right-0 rounded bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-700">
                Batas {formatRupiah(data.daily_budget)}
              </span>
            </div>

            {data.daily_trend.map((point) => {
              const heightPct = point.total > 0 ? Math.max((point.total / maxTrend) * 100, 6) : 3;
              const overDaily = point.total > data.daily_budget;
              return (
                <div
                  key={point.date}
                  className="group relative flex flex-1 flex-col items-center justify-end h-full"
                >
                  <div className="pointer-events-none absolute -top-7 z-10 hidden whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 font-mono text-[11px] text-white shadow group-hover:block">
                    {formatRupiah(point.total)}
                  </div>
                  <div
                    className={`w-full max-w-[44px] rounded-t-lg transition-all duration-300 ${
                      point.total === 0
                        ? "bg-slate-100"
                        : overDaily
                          ? "bg-rose-400 group-hover:bg-rose-500"
                          : "bg-emerald-500 group-hover:bg-emerald-600"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-2 sm:gap-4">
            {data.daily_trend.map((point) => (
              <div
                key={point.date}
                className="flex-1 text-center text-[11px] font-medium text-slate-500"
              >
                {point.label}
              </div>
            ))}
          </div>
        </div>

        {/* Category Breakdown */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="text-base font-bold text-slate-900">Pos Pengeluaran Bulan Ini</h3>
          <p className="text-xs text-slate-500">
            Deteksi kebocoran kecil harian berdasarkan kategori
          </p>

          <div className="mt-5 space-y-4">
            {data.category_breakdown.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                Belum ada pengeluaran tercatat bulan ini.
              </p>
            ) : (
              data.category_breakdown.map((cat) => (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{cat.category}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatRupiah(cat.total)} ({cat.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-500"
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
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Tagihan Langganan Terdekat
              </h3>
              <p className="text-xs text-slate-500">Jatuh tempo dalam 7 hari ke depan</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("subscriptions")}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Lihat Semua
            </button>
          </div>

          {data.upcoming_subscriptions.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 text-sm text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>Tidak ada tagihan langganan yang jatuh tempo dalam 7 hari ke depan.</span>
            </div>
          ) : (
            <div className="space-y-3">
              {data.upcoming_subscriptions.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{sub.name}</p>
                    <p className="text-xs text-slate-500">
                      Jatuh tempo: {formatDateId(sub.next_due_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-slate-900">
                      {formatRupiah(sub.cost)}
                    </p>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        sub.days_until_due <= 2
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-700"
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
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Transaksi Harian Terbaru</h3>
              <p className="text-xs text-slate-500">Pengeluaran terbaru yang tercatat</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("tracker")}
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Kelola Riwayat
            </button>
          </div>

          {data.recent_expenses.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
              Belum ada transaksi tercatat.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_expenses.map((exp) => (
                <div key={exp.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {exp.merchant}
                      </p>
                      {exp.source === "ocr" && (
                        <span className="shrink-0 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 ring-1 ring-teal-200">
                          OCR Struk
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {exp.category} • {formatDateId(exp.expense_date)}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-bold tabular-nums text-slate-900">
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
