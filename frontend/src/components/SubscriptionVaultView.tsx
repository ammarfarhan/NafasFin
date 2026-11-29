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
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: "success" | "error") => void;
}

const SUB_CATEGORIES = [
  "Musik & Hiburan",
  "Streaming Video",
  "Cloud & Produktivitas",
  "Desain & Tools",
  "AI & Edukasi",
  "Olahraga & Gaya Hidup",
  "Lainnya",
];

const CYCLE_LABELS: Record<BillingCycle, string> = {
  weekly: "Mingguan",
  monthly: "Bulanan",
  yearly: "Tahunan",
};

function computeAnnual(cost: number, cycle: BillingCycle): number {
  if (!Number.isFinite(cost) || cost <= 0) return 0;
  if (cycle === "weekly") return cost * 52;
  if (cycle === "yearly") return cost;
  return cost * 12;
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
  onRefresh,
  onNotify,
}: SubscriptionVaultViewProps) {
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
      onNotify("Isi nama layanan dan biaya langganan lebih dari 0.", "error");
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
      onNotify("Langganan berhasil ditambahkan ke Subscription Vault.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Gagal menambah langganan.", "error");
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
          ? "Langganan diaktifkan kembali."
          : "Langganan dijeda dari hitungan biaya aktif."
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Gagal memperbarui status.", "error");
    }
  }

  async function handleDelete(id: number) {
    try {
      await api.deleteSubscription(id);
      setSimulatedCanceledIds((prev) => prev.filter((x) => x !== id));
      await onRefresh();
      onNotify("Langganan berhasil dihapus.");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Gagal menghapus langganan.", "error");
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
              Kalkulator Akumulasi Biaya Subscription Tahunan
            </span>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Total Biaya Langgananmu:{" "}
              <span className="whitespace-nowrap">
                <span className="font-mono text-green-200 tabular-nums">
                  {formatRupiah(summary.annual_total)}
                </span>
                <span className="text-base font-normal text-violet-100"> / tahun</span>
              </span>
            </h2>
            <p className="text-sm text-violet-100">
              Setara{" "}
              <strong className="font-mono text-white">
                {formatRupiah(summary.monthly_equivalent_total)}/bulan
              </strong>{" "}
              dari {summary.active_count} layanan aktif. Cek &quot;bocor halus&quot; yang jarang
              terpakai di simulasi sebelah kanan.
            </p>
          </div>

          <div className="rounded-[0.35rem] border border-white/20 bg-white/10 p-4 backdrop-blur-sm lg:col-span-5">
            <div className="flex items-center justify-between text-xs font-semibold text-white">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" />
                Simulasi Penghematan (Audit Bocor Halus)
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
                <p className="text-xs text-violet-100/90">Potensi Hemat / Tahun</p>
                <p className="mt-1 font-mono text-lg font-bold text-green-200 tabular-nums">
                  {formatRupiah(simulatedSavingsPerYear)}
                </p>
              </div>
              <div className="rounded-[0.3rem] bg-black/20 p-3">
                <p className="text-xs text-violet-100/90">Proyeksi Setelah Audit</p>
                <p className="mt-1 font-mono text-lg font-bold text-white tabular-nums">
                  {formatRupiah(projectedAnnualAfterAudit)}
                </p>
              </div>
            </div>
            <p className="mt-2.5 text-xs text-violet-100">
              Centang &quot;Simulasi Berhenti&quot; pada daftar di bawah untuk menghitung
              penghematan tahunan.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content: Form + Active List */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form Input Langganan */}
        <section className="minia-card p-6 lg:col-span-5">
          <h3 className="text-lg font-bold text-slate-800 dark:text-gray-100">Tambah Langganan Layanan</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
            Catat layanan streaming, cloud, aplikasi desain, atau membership rutin.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                Nama Layanan *
              </label>
              <input
                type="text"
                placeholder="cth. Spotify Student, Netflix, iCloud+"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Biaya per Tagihan (Rp) *
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="cth. 54000"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 font-mono text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Siklus Tagihan
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className="w-full rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  <option value="monthly">Bulanan (x12/thn)</option>
                  <option value="yearly">Tahunan (x1/thn)</option>
                  <option value="weekly">Mingguan (x52/thn)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Kategori Layanan
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3.5 py-2.5 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                >
                  {SUB_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Tanggal Jatuh Tempo Berikutnya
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
                Catatan (Opsional)
              </label>
              <input
                type="text"
                placeholder="cth. Akun patungan 2 orang / perlu dicek bulan depan"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            {/* Live Annual Calculator Preview */}
            <div className="rounded-[0.35rem] border border-violet-200 bg-violet-50/80 p-3.5 dark:border-violet-500/30 dark:bg-violet-500/15">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-violet-800 dark:text-violet-200">
                  Estimasi Akumulasi Tahunan:
                </span>
                <span className="font-mono text-sm font-bold text-violet-600 dark:text-violet-300">
                  {formatRupiah(previewAnnualCost)} / tahun
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-600 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? "Menyimpan..." : "Tambahkan ke Subscription Vault"}
            </button>
          </form>
        </section>

        {/* Active Subscriptions List */}
        <section className="minia-card p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-gray-100">
                Daftar Langganan ({summary.items.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-300">
                {summary.due_soon_count} langganan aktif akan jatuh tempo dalam 7 hari ke depan
              </p>
            </div>
          </div>

          {summary.items.length === 0 ? (
            <div className="rounded-xl bg-[#fbfaff] dark:bg-zinc-700/50 p-6 text-center text-sm text-slate-500 dark:text-gray-300">
              Belum ada langganan tercatat. Tambahkan langganan rutinmu di form sebelah kiri.
            </div>
          ) : (
            <div className="space-y-3">
              {summary.items.map((sub) => {
                const isSimulatedOff = simulatedCanceledIds.includes(sub.id);
                const dueLabel =
                  sub.days_until_due < 0
                    ? `Lewat ${Math.abs(sub.days_until_due)} hari`
                    : sub.days_until_due === 0
                      ? "Jatuh tempo hari ini"
                      : `${sub.days_until_due} hari lagi`;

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
                          <span className="rounded-full bg-slate-100 dark:bg-zinc-700 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:text-gray-200">
                            {sub.category}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              sub.active ? dueClass : "bg-slate-200 text-slate-600 dark:bg-zinc-600 dark:text-gray-300"
                            }`}
                          >
                            {sub.active ? dueLabel : "Dijeda"}
                          </span>
                        </div>

                        <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-gray-300">
                          <CalendarClock className="h-3.5 w-3.5" />
                          Jatuh tempo: {formatDateId(sub.next_due_date)} • Siklus:{" "}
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
                          Akumulasi: {formatRupiah(sub.annual_cost)}/thn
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
                          Simulasi Berhenti (hitung hemat tahunan)
                        </label>
                      ) : (
                        <span className="text-xs text-violet-100/90">
                          Tidak dihitung dalam pengeluaran tahunan aktif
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
                              Jeda
                            </>
                          ) : (
                            <>
                              <PlayCircle className="h-3.5 w-3.5 text-violet-500 dark:text-violet-300" />
                              Aktifkan
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sub.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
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
