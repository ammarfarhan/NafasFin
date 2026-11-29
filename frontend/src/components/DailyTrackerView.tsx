"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  FileImage,
  Loader2,
  Plus,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { api, formatDateId, formatRupiah } from "@/lib/api";
import type { Expense, ExpenseCreatePayload, ReceiptItem } from "@/types/nafasfin";

interface DailyTrackerViewProps {
  expenses: Expense[];
  categories?: string[];
  categoryColors?: Record<string, string>;
  onExpenseCreated: () => Promise<void>;
  onExpenseDeleted: (id: number) => Promise<void>;
  onNotify: (msg: string, tone?: "success" | "error") => void;
}

const DEFAULT_CATEGORIES = [
  "Makan & Minum",
  "Kopi & Nongkrong",
  "Belanja Harian",
  "Transportasi",
  "Tagihan & Pulsa",
  "Hiburan",
  "Lainnya",
];

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function DailyTrackerView({
  expenses,
  categories: propCategories,
  categoryColors = {},
  onExpenseCreated,
  onExpenseDeleted,
  onNotify,
}: DailyTrackerViewProps) {
  const categoryOptions = propCategories && propCategories.length > 0 ? propCategories : DEFAULT_CATEGORIES;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Form states
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Makan & Minum");
  const [expenseDate, setExpenseDate] = useState(todayIso());
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<ReceiptItem[]>([]);
  const [source, setSource] = useState<"manual" | "ocr">("manual");
  const [submitting, setSubmitting] = useState(false);

  // OCR states
  const [scanning, setScanning] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrRawText, setOcrRawText] = useState("");
  const [ocrEngine, setOcrEngine] = useState("");
  const [privacyNotice, setPrivacyNotice] = useState("");
  const [showRawText, setShowRawText] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("Semua");

  async function processReceiptFile(file: File) {
    if (!file.type.startsWith("image/")) {
      onNotify("Please select an image file (PNG, JPG, WEBP).", "error");
      return;
    }
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    const localObjectUrl = URL.createObjectURL(file);
    setPreviewUrl(localObjectUrl);
    setScanning(true);

    try {
      const result = await api.scanReceipt(file);
      setMerchant(result.merchant || "");
      setAmount(result.amount > 0 ? String(result.amount) : "");
      setExpenseDate(result.expense_date || todayIso());
      if (categoryOptions.includes(result.category)) {
        setCategory(result.category);
      } else {
        setCategory(categoryOptions[0] || "Belanja Harian");
      }
      setNotes(result.notes || "");
      setItems(result.items || []);
      setSource("ocr");
      setOcrRawText(result.raw_text || "");
      setOcrEngine(result.engine_used || "");
      setPrivacyNotice(result.privacy_notice || "");
      onNotify(
        result.amount > 0
          ? "Receipt extracted! Review or edit the fields before saving."
          : "Receipt scanned. Please fill in the total amount before saving."
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to scan receipt.", "error");
    } finally {
      setScanning(false);
    }
  }

  async function handleSampleReceipt() {
    setScanning(true);
    try {
      const sampleFile = await api.fetchSampleReceiptFile();
      await processReceiptFile(sampleFile);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to load sample receipt.", "error");
      setScanning(false);
    }
  }

  function clearForm() {
    setMerchant("");
    setAmount("");
    setCategory("Makan & Minum");
    setExpenseDate(todayIso());
    setNotes("");
    setItems([]);
    setSource("manual");
    setOcrRawText("");
    setOcrEngine("");
    setPrivacyNotice("");
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!merchant.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      onNotify("Please enter a merchant name and an amount greater than 0.", "error");
      return;
    }

    const payload: ExpenseCreatePayload = {
      merchant: merchant.trim(),
      amount: Math.round(numericAmount),
      category,
      expense_date: expenseDate,
      notes: notes.trim(),
      items,
      source,
    };

    setSubmitting(true);
    try {
      await api.createExpense(payload);
      await onExpenseCreated();
      onNotify("Expense saved and dashboard updated.");
      clearForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save expense.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  const filteredExpenses = expenses.filter((exp) => {
    const matchesCat = filterCategory === "Semua" || exp.category === filterCategory;
    const term = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !term ||
      exp.merchant.toLowerCase().includes(term) ||
      exp.notes.toLowerCase().includes(term);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Grid: Receipt Scanner + Daily Expense Form */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Receipt Scanner OCR Card */}
        <section className="minia-card p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-600 dark:bg-violet-500/15 dark:text-violet-300">
                <ScanLine className="h-3.5 w-3.5" />
                Receipt Scanner (OCR)
              </span>
              <h2 className="mt-2 text-lg font-bold text-slate-800 dark:text-gray-100">
                Upload Receipt Image
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
                Automatically extract merchant name, line items, and total into the form.
              </p>
            </div>
          </div>

          {/* Privacy Assurance Box */}
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-violet-200 bg-violet-50/70 p-3 text-xs text-violet-900 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-500 dark:text-violet-300" />
            <div>
              <p className="font-semibold">Zero-Storage Privacy</p>
              <p className="text-violet-800/90 dark:text-violet-200/90">
                Receipt images are processed in memory from your file upload and are never saved to disk or database.
              </p>
            </div>
          </div>

          {/* Upload Zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void processReceiptFile(dropped);
            }}
            className="mt-4 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#e9e9ef] dark:border-zinc-600 bg-[#fbfaff] p-5 text-center transition hover:border-violet-400 hover:bg-violet-50/40 dark:bg-zinc-700/40 dark:hover:bg-violet-500/10"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processReceiptFile(file);
              }}
            />

            {scanning ? (
              <div className="flex flex-col items-center gap-2 py-4">
                <Loader2 className="h-8 w-8 animate-spin text-violet-500 dark:text-violet-300" />
                <p className="text-sm font-semibold text-slate-700 dark:text-gray-200">
                  Extracting receipt text & total...
                </p>
              </div>
            ) : previewUrl ? (
              <div className="w-full space-y-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Receipt preview"
                  className="mx-auto max-h-48 rounded-xl border border-[#e9e9ef] dark:border-zinc-600 object-contain shadow-sm"
                />
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-gray-200 hover:bg-[#fbfaff] dark:bg-zinc-700/50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Change Receipt File
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300">
                  <FileImage className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-gray-100">
                  Drag & drop or choose a receipt image
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">PNG, JPG, or WEBP (max 8 MB)</p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-600"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Receipt
                </button>
              </>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={scanning}
              onClick={handleSampleReceipt}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Try Sample Receipt
            </button>
          </div>

          {/* OCR Feedback & Raw Text */}
          {(ocrEngine || privacyNotice) && (
            <div className="mt-4 space-y-2 rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-[#fbfaff] dark:bg-zinc-700/50 p-3 text-xs">
              <div className="flex items-center justify-between text-slate-500 dark:text-gray-300 dark:text-gray-300">
                <span className="inline-flex items-center gap-1 font-semibold text-violet-600 dark:text-violet-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  OCR ready to review
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-gray-300">{ocrEngine}</span>
              </div>
              {privacyNotice && <p className="text-slate-500 dark:text-gray-300 dark:text-gray-300">{privacyNotice}</p>}
              {ocrRawText && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRawText((v) => !v)}
                    className="font-semibold text-violet-600 hover:underline dark:text-violet-300"
                  >
                    {showRawText ? "Hide raw OCR text" : "Show raw OCR text"}
                  </button>
                  {showRawText && (
                    <pre className="mt-2 max-h-36 overflow-auto rounded-lg bg-slate-900 p-2.5 font-mono text-xs text-green-300">
                      {ocrRawText}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}
        </section>

        {/* Daily Expense Form */}
        <section className="minia-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-800 dark:text-gray-100">New Daily Expense</h2>
              <p className="text-xs text-slate-500 dark:text-gray-300">
                {source === "ocr"
                  ? "Auto-filled from receipt — feel free to edit any field before saving."
                  : "Log daily expenses to stay on top of your budget."}
              </p>
            </div>
            {source === "ocr" && (
              <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-200">
                Source: OCR Scan
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Merchant / Description *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Starbucks, Grocery, Grab"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  required
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Amount (IDR) *
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="e.g. 25000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 font-mono text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
                  required
                />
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
                  Date
                </label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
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
                placeholder="e.g. Team lunch, weekly groceries"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 dark:border-zinc-600 dark:bg-zinc-700/50 text-sm text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            {items.length > 0 && (
              <div className="rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-[#fbfaff] dark:bg-zinc-700/50 p-3.5">
                <p className="mb-2 text-xs font-semibold text-slate-700 dark:text-gray-200">
                  Detected Receipt Items ({items.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {items.map((item, idx) => (
                    <span
                      key={`${item.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-2.5 py-1 text-xs text-slate-700 dark:text-gray-200"
                    >
                      <span>{item.name}</span>
                      <span className="font-mono font-semibold text-violet-600 dark:text-violet-300">
                        {formatRupiah(item.price)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-600 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {submitting ? "Saving..." : "Save Expense"}
              </button>
              <button
                type="button"
                onClick={clearForm}
                className="rounded-xl border border-[#e9e9ef] dark:border-zinc-600 px-4 py-2.5 text-sm font-medium text-slate-500 dark:text-gray-300 dark:text-gray-300 transition hover:bg-[#fbfaff] dark:bg-zinc-700/50"
              >
                Clear Form
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Expense History List */}
      <section className="minia-card p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800 dark:text-gray-100">
              Expense History ({filteredExpenses.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-gray-300">
              Track every expense to keep your spending mindful
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search merchant or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border border-[#e9e9ef] dark:border-zinc-600 py-2 pl-9 pr-3 text-xs text-slate-800 dark:text-gray-100 focus:border-violet-400 focus:outline-none"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-xl border border-[#e9e9ef] dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-gray-200 focus:border-violet-400 focus:outline-none"
            >
              <option value="Semua">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {filteredExpenses.length === 0 ? (
            <p className="rounded-xl bg-[#fbfaff] dark:bg-zinc-700/50 p-6 text-center text-sm text-slate-500 dark:text-gray-300">
              No transactions match your filter.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#e9e9ef] dark:border-zinc-600 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-300">
                  <th className="pb-3 pr-4">Date</th>
                  <th className="pb-3 pr-4">Merchant / Notes</th>
                  <th className="pb-3 pr-4">Category</th>
                  <th className="pb-3 pr-4 text-right">Amount</th>
                  <th className="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e9e9ef] dark:divide-zinc-600">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-[#fbfaff] dark:bg-zinc-700/50">
                    <td className="whitespace-nowrap py-3 pr-4 text-xs text-slate-500 dark:text-gray-300 dark:text-gray-300">
                      {formatDateId(exp.expense_date)}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 dark:text-gray-100">{exp.merchant}</span>
                        {exp.source === "ocr" && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-500/30 dark:text-sky-300">
                            OCR
                          </span>
                        )}
                      </div>
                      {exp.notes && <p className="text-xs text-slate-500 dark:text-gray-300">{exp.notes}</p>}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      {(() => {
                        const catColor = categoryColors[exp.category] || "#74788d";
                        return (
                          <span
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-gray-100"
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
                            {exp.category}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-right font-mono font-bold tabular-nums text-slate-800 dark:text-gray-100">
                      {formatRupiah(exp.amount)}
                    </td>
                    <td className="whitespace-nowrap py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onExpenseDeleted(exp.id)}
                        title="Delete expense"
                        className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
