"use client";

import { useMemo, useState } from "react";
import {
  Calculator,
  CalendarClock,
  PauseCircle,
  PlayCircle,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api, formatDateId, formatRupiah } from "@/lib/api";
import type { BillingCycle, SubscriptionSummary } from "@/types/nafasfin";

interface SubscriptionVaultViewProps {
  summary: SubscriptionSummary;
  categories?: string[];
  categoryColors?: Record<string, string>;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: "success" | "error") => void;
}

const DEFAULT_SUB_CATEGORIES = [
  "Musik & Hiburan",
  "Streaming Video",
  "Cloud & Produktivitas",
  "Desain & Tools",
  "AI & Edukasi",
  "Olahraga & Gaya Hidup",
  "Lainnya",
];

const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: "1 Month",
  bimonthly: "2 Months",
  quarterly: "3 Months",
  semiannual: "6 Months",
  yearly: "1 Year",
};

const CYCLE_MULTIPLIER: Record<BillingCycle, number> = {
  monthly: 12,
  bimonthly: 6,
  quarterly: 4,
  semiannual: 2,
  yearly: 1,
};

function computeAnnual(cost: number, cycle: BillingCycle): number {
  if (!Number.isFinite(cost) || cost <= 0) return 0;
  return cost * (CYCLE_MULTIPLIER[cycle] ?? 12);
}

function defaultDueDate(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function SubscriptionVaultView({
  summary,
  categories: propCategories,
  categoryColors = {},
  onRefresh,
  onNotify,
}: SubscriptionVaultViewProps) {
  const categoryOptions = propCategories && propCategories.length > 0 ? propCategories : DEFAULT_SUB_CATEGORIES;
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Musik & Hiburan");
  const [cost, setCost] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [nextDueDate, setNextDueDate] = useState(defaultDueDate());
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Interactive What-If Calculator state: tracks IDs temporarily unchecked to simulate cancellation savings
  const [simulatedCanceledIds, setSimulatedCanceledIds] = useState<number[]>([]);

  const previewAnnualCost = useMemo(
    () => computeAnnual(Number(cost), billingCycle),
    [cost, billingCycle]
  );

  const simulatedSavingsPerYear = useMemo(() => {
    return summary.items
      .filter((s) => s.active && simulatedCanceledIds.includes(s.id))
      .reduce((acc, s) => acc + s.annual_cost, 0);
  }, [summary.items, simulatedCanceledIds]);

  const projectedAnnualAfterAudit = Math.max(
    summary.annual_total - simulatedSavingsPerYear,
    0
  );

  function toggleSimulation(id: number) {
    setSimulatedCanceledIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericCost = Number(cost);
    if (!name.trim() || !Number.isFinite(numericCost) || numericCost <= 0) {
      onNotify("Please enter a service name and a cost greater than 0.", "error");
      return;
    }

    setSubmitting(true);
    try {
      await api.createSubscription({
        name: name.trim(),
        category,
        cost: Math.round(numericCost),
        billing_cycle: billingCycle,
        next_due_date: nextDueDate,
        active: true,
        notes: notes.trim(),
      });
      await onRefresh();
      setName("");
      setCost("");
      setNotes("");
      setNextDueDate(defaultDueDate());
      onNotify("Subscription added to Subscription Vault.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to add subscription.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(id: number, currentActive: boolean) {
    try {
      await api.updateSubscription(id, { active: !currentActive });
      await onRefresh();
      onNotify(
        !currentActive
          ? "Subscription resumed."
          : "Subscription paused from active total."
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to update status.", "error");
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteSubscription(id);
      setSimulatedCanceledIds((prev) => prev.filter((x) => x !== id));
      await onRefresh();
      onNotify("Subscription deleted.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to delete subscription.", "error");
    }
  }

  return (
    <div className="space-y-6">
      {/* Annual Cost Accumulation Calculator Hero */}
      <section className="rounded-[0.35rem] border border-violet-500/40 bg-gradient-to-br from-violet-600 via-violet-500 to-violet-700 p-6 text-white shadow-sm">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
              <Calculator className="h-3.5 w-3.5" />
              Annual Subscription Cost Calculator
            </span>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Total Annual Subscriptions:{" "}
              <span className="whitespace-nowrap">
                <span className="font-mono text-green-200 tabular-nums">
                  {formatRupiah(summary.annual_total)}
                </span>
                <span className="text-base font-normal text-violet-100"> / year</span>
              </span>
            </h2>
            <p className="text-sm text-violet-100">
              Equivalent to{" "}
              <strong className="font-mono text-white">
                {formatRupiah(summary.monthly_equivalent_total)}/mo
              </strong>{" "}
              across {summary.active_count} active plans. Audit unused subscriptions on the right.
            </p>
          </div>

          <div className="rounded-[0.35rem] border border-white/20 bg-white/10 p-4 backdrop-blur-sm lg:col-span-5">
            <div className="flex items-center justify-between text-xs font-semibold text-white">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Savings Simulator (Audit)
              </span>
              {simulatedCanceledIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSimulatedCanceledIds([])}
                  className="text-slate-300 underline hover:text-white"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-[0.3rem] bg-black/20 p-3">
                <p className="text-xs text-violet-100/90">Potential Savings / Year</p>
                <p className="mt-1 font-mono text-lg font-bold text-green-200 tabular-nums">
                  {formatRupiah(simulatedSavingsPerYear)}
                </p>
              </div>
              <div className="rounded-[0.3rem] bg-black/20 p-3">
                <p className="text-xs text-violet-100/90">Projected After Audit</p>
                <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {formatRupiah(projectedAnnualAfterAudit)}
                </p>
              </div>
            </div>
            <p className="mt-2.5 text-xs text-violet-100">
              Check "Simulate Cancel" on any plan below to calculate your annual savings.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content: Form + Active List */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Input Langganan */}
        <section className="minia-card p-6 lg:col-span-5">
          <h3 className="text-lg font-bold text-slate-800 dark:text-gray-100">Add Subscription</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
            Track streaming, cloud storage, design tools, or recurring memberships.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                Service Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Spotify, Netflix, iCloud+"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Cost per Cycle (IDR) *
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="e.g. 54000"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 font-mono text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Billing Cycle
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className="w-full rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  <option value="monthly">1 Month (x12/yr)</option>
                  <option value="bimonthly">2 Months (x6/yr)</option>
                  <option value="quarterly">3 Months (x4/yr)</option>
                  <option value="semiannual">6 Months (x2/yr)</option>
                  <option value="yearly">1 Year (x1/yr)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Next Due Date
                </label>
                <input
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Shared family plan / review next month"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            {/* Live Annual Calculator Preview */}
            <div className="rounded-[0.35rem] border border-violet-200 bg-violet-50/80 p-3.5 dark:border-violet-500/30 dark:bg-violet-500/15">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-violet-800 dark:text-violet-200">
                  Estimated Annual Cost:
                </span>
                <span className="font-mono text-sm font-bold text-violet-600 dark:text-violet-300">
                  {formatRupiah(previewAnnualCost)} / year
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-600 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? "Saving..." : "Add to Subscription Vault"}
            </button>
          </form>
        </section>

        {/* Active Subscriptions List */}
        <section className="minia-card p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-gray-100">
                Subscriptions ({summary.items.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-300">
                {summary.due_soon_count} active subscriptions due within 7 days
              </p>
            </div>
          </div>

          {summary.items.length === 0 ? (
            <div className="rounded-xl bg-[#fbfaff] dark:bg-zinc-700/50 p-6 text-center text-sm text-slate-500 dark:text-gray-300">
              No subscriptions yet. Add your recurring services on the left.
            </div>
          ) : (
            <div className="space-y-3">
              {summary.items.map((sub) => {
                const isSimulatedOff = simulatedCanceledIds.includes(sub.id);
                const dueLabel =
                  sub.days_until_due < 0
                    ? `Overdue ${Math.abs(sub.days_until_due)}d`
                    : sub.days_until_due === 0
                      ? "Due today"
                      : `In ${sub.days_until_due}d`;

                const dueClass =
                  sub.days_until_due <= 3
                    ? "bg-red-500/15 text-red-700 dark:text-red-300"
                    : sub.days_until_due <= 7
                      ? "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                      : "bg-green-500/15 text-green-700 dark:text-green-300";

                return (
                  <div
                    key={sub.id}
                    className={`rounded-[0.35rem] border p-4 transition ${
                      !sub.active
                        ? "border-[#e9e9ef] dark:border-zinc-600 bg-[#fbfaff] dark:bg-zinc-700/50 opacity-70"
                        : isSimulatedOff
                          ? "border-amber-300 bg-amber-50/50 dark:border-amber-500/40 dark:bg-amber-500/10"
                          : "border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800"
                    }`}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-base font-bold text-slate-800 dark:text-gray-100">{sub.name}</h4>
                          {(() => {
                            const catColor = categoryColors[sub.category] || "#74788d";
                            return (
                              <span
                                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium text-slate-800 dark:text-gray-100"
                                style={{
                                  backgroundColor: `${catColor}18`,
                                  borderColor: `${catColor}45`,
                                }}
                              >
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: catColor }}
                                  aria-hidden="true"
                                />
                                {sub.category}
                              </span>
                            );
                          })()}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              sub.active ? dueClass : "bg-slate-200 text-slate-600 dark:bg-zinc-600 dark:text-gray-300"
                            }`}
                          >
                            {sub.active ? dueLabel : "Paused"}
                          </span>
                        </div>

                        <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-gray-300">
                          <CalendarClock className="h-3.5 w-3.5" />
                          Next due: {formatDateId(sub.next_due_date)} • Cycle:{" "}
                          {CYCLE_LABELS[sub.billing_cycle]}
                        </p>
                        {sub.notes && <p className="text-xs text-slate-500 dark:text-gray-300">{sub.notes}</p>}
                      </div>

                      <div className="text-left sm:text-right">
                        <p className="font-mono text-base font-bold tabular-nums text-slate-800 dark:text-gray-100">
                          {formatRupiah(sub.cost)}
                          <span className="text-xs font-normal text-slate-500 dark:text-gray-300">
                            /{CYCLE_LABELS[sub.billing_cycle].toLowerCase()}
                          </span>
                        </p>
                        <p className="font-mono text-xs font-semibold text-violet-600 dark:text-violet-300">
                          Annualized: {formatRupiah(sub.annual_cost)}/yr
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e9e9ef] dark:border-zinc-600 pt-3">
                      {sub.active ? (
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-500 dark:text-gray-300">
                          <input
                            type="checkbox"
                            checked={isSimulatedOff}
                            onChange={() => toggleSimulation(sub.id)}
                            className="h-4 w-4 rounded border-[#e9e9ef] dark:border-zinc-600 text-violet-500 dark:text-violet-300 focus:ring-violet-500"
                          />
                          Simulate Cancel (calculate annual savings)
                        </label>
                      ) : (
                        <span className="text-xs text-violet-100/90">
                          Excluded from active annual spend
                        </span>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(sub.id, sub.active)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#e9e9ef] dark:border-zinc-600 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-[#fbfaff] dark:hover:bg-zinc-700"
                        >
                          {sub.active ? (
                            <>
                              <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                              Pause
                            </>
                          ) : (
                            <>
                              <PlayCircle className="h-3.5 w-3.5 text-violet-500 dark:text-violet-300" />
                              Resume
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sub.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
