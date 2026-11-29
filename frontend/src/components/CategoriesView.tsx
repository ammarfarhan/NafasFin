"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Tags, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import type { CategoryItem, CategoryKind } from "@/types/nafasfin";

interface CategoriesViewProps {
  categories: CategoryItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: "success" | "error") => void;
}

const COLOR_SWATCHES = [
  { label: "Violet", hex: "#5156be" },
  { label: "Emerald", hex: "#2ab57d" },
  { label: "Sky", hex: "#4ba6ef" },
  { label: "Amber", hex: "#ffbf53" },
  { label: "Coral", hex: "#fd625e" },
  { label: "Indigo", hex: "#7176cf" },
  { label: "Slate", hex: "#74788d" },
];

export function CategoriesView({
  categories,
  onRefresh,
  onNotify,
}: CategoriesViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<CategoryKind>("expense");
  const [color, setColor] = useState("#5156be");
  const [submitting, setSubmitting] = useState(false);
  const [filterKind, setFilterKind] = useState<"all" | CategoryKind>("all");

  function startEdit(cat: CategoryItem) {
    setEditingId(cat.id);
    setName(cat.name);
    setKind(cat.kind);
    setColor(cat.color || "#5156be");
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setKind("expense");
    setColor("#5156be");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      onNotify("Please enter a category name.", "error");
      return;
    }

    setSubmitting(true);
    try {
      if (editingId !== null) {
        await api.updateCategory(editingId, { name: trimmed, color });
        onNotify("Category updated.");
      } else {
        await api.createCategory({ name: trimmed, kind, color });
        onNotify("Category created.");
      }
      await onRefresh();
      resetForm();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to save category.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(cat: CategoryItem) {
    try {
      await api.deleteCategory(cat.id);
      if (editingId === cat.id) resetForm();
      await onRefresh();
      onNotify(`Category "${cat.name}" deleted.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Failed to delete category.", "error");
    }
  }

  const visibleCategories = categories.filter((c) =>
    filterKind === "all" ? true : c.kind === filterKind
  );
  const expenseCount = categories.filter((c) => c.kind === "expense").length;
  const subCount = categories.filter((c) => c.kind === "subscription").length;

  return (
    <div className="animate-fade-up grid gap-6 lg:grid-cols-12">
      {/* Add / Edit Category Form */}
      <section className="minia-card p-6 lg:col-span-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-gray-100">
              {editingId !== null ? "Edit Category" : "Add Category"}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-gray-300">
              {editingId !== null
                ? "Renaming also updates existing records using this category."
                : "Organize expenses and subscriptions with custom categories."}
            </p>
          </div>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-500 dark:bg-violet-500/15 dark:text-violet-300">
            <Tags className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="cat-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200"
            >
              Category Name *
            </label>
            <input
              id="cat-name"
              type="text"
              placeholder="e.g. Health & Fitness, Utilities"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 dark:border-zinc-600 dark:bg-zinc-700/50 dark:text-gray-100"
              required
            />
          </div>

          <div>
            <label
              htmlFor="cat-kind"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-gray-200"
            >
              Type
            </label>
            <select
              id="cat-kind"
              value={kind}
              disabled={editingId !== null}
              onChange={(e) => setKind(e.target.value as CategoryKind)}
              className="w-full rounded-xl border border-[#e9e9ef] bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 disabled:opacity-60 dark:border-zinc-600 dark:bg-zinc-800 dark:text-gray-100"
            >
              <option value="expense">Expense (Daily Tracker)</option>
              <option value="subscription">Subscription (Vault)</option>
            </select>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold text-slate-700 dark:text-gray-200">
              Badge Color
            </span>
            <div className="flex flex-wrap gap-2.5">
              {COLOR_SWATCHES.map((swatch) => {
                const selected = color.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setColor(swatch.hex)}
                    aria-label={`Select ${swatch.label} color`}
                    aria-pressed={selected}
                    title={swatch.label}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                      selected ? "ring-2 ring-violet-500 ring-offset-2 dark:ring-offset-zinc-800" : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {selected && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="minia-btn-primary flex-1 py-2.5 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {submitting
                ? "Saving..."
                : editingId !== null
                  ? "Save Changes"
                  : "Add Category"}
            </button>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="minia-btn-secondary py-2.5 text-sm"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Categories List */}
      <section className="minia-card p-6 lg:col-span-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-gray-100">
              Manage Categories ({visibleCategories.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-gray-300">
              {expenseCount} expense • {subCount} subscription
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-zinc-700">
            {(
              [
                { key: "all", label: "All" },
                { key: "expense", label: "Expense" },
                { key: "subscription", label: "Subscription" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterKind(tab.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  filterKind === tab.key
                    ? "bg-white text-violet-600 shadow-sm dark:bg-zinc-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-gray-300 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleCategories.length === 0 ? (
          <p className="rounded-xl bg-[#fbfaff] p-6 text-center text-sm text-slate-500 dark:bg-zinc-700/50 dark:text-gray-300">
            No categories found in this view.
          </p>
        ) : (
          <div className="divide-y divide-[#e9e9ef] dark:divide-zinc-600">
            {visibleCategories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color || "#5156be" }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-sm font-semibold text-slate-800 dark:text-gray-100">
                    {cat.name}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      cat.kind === "expense"
                        ? "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300"
                        : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                    }`}
                  >
                    {cat.kind === "expense" ? "Expense" : "Subscription"}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    title="Edit category"
                    aria-label={`Edit ${cat.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#e9e9ef] px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-[#fbfaff] dark:border-zinc-600 dark:text-gray-200 dark:hover:bg-zinc-700"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
                    title="Delete category"
                    aria-label={`Delete ${cat.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
