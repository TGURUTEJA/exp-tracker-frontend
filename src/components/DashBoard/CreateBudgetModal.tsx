"use client";

import { createBudget, getCategories } from "@/app/actions";
import type { BudgetPayload } from "@/types/BudgetTypes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

interface CreateBudgetModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
}

type FormState = {
  categoryId: string;
  year: string;
  month: string;
  amount: string;
  isActive: boolean;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const inputClass =
  "mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none transition focus:border-yellow-400/70";

function emptyForm(): FormState {
  const now = new Date();
  return {
    categoryId: "",
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1),
    amount: "",
    isActive: true,
  };
}

export default function CreateBudgetModal({ open, setOpen }: CreateBudgetModalProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    enabled: open,
  });
  const categories =
    categoriesQuery.data && !categoriesQuery.data.error
      ? categoriesQuery.data.data ?? []
      : [];

  useEffect(() => {
    if (open) {
      setForm(emptyForm());
      setErrorMessage(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    const payload: BudgetPayload = {
      categoryId: Number(form.categoryId),
      year: Number(form.year),
      month: Number(form.month),
      amount: Number(form.amount),
      isActive: form.isActive,
    };
    setIsSaving(true);
    try {
      const response = await createBudget(payload);
      if (response.error) throw new Error(response.message || "Budget could not be saved");
      await queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Budget could not be saved.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-budget-title"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-2xl sm:p-6"
      >
        <button
          type="button"
          aria-label="Close add budget dialog"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
        <h2 id="create-budget-title" className="mb-1 pr-8 text-xl font-bold text-white">Add budget</h2>
        <p className="mb-5 text-sm text-slate-400">One limit per category, per month.</p>

        {errorMessage && <p role="alert" className="mb-3 rounded-lg bg-red-950/50 p-3 text-sm text-red-200">{errorMessage}</p>}
        {categoriesQuery.isError && <p role="alert" className="mb-3 text-sm text-red-300">Could not load categories: {categoriesQuery.error.message}</p>}
        {!categoriesQuery.isPending && !categoriesQuery.isError && categories.length === 0 && (
          <p className="mb-3 rounded-lg border border-amber-400/20 bg-amber-950/20 p-3 text-sm text-amber-100">Create a category before adding a budget.</p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block text-xs text-slate-400">
            Category
            <select required value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} className={inputClass}>
              <option value="">Select a category</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs text-slate-400">
              Month
              <select required value={form.month} onChange={(event) => setForm({ ...form, month: event.target.value })} className={inputClass}>
                {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
              </select>
            </label>
            <label className="block text-xs text-slate-400">
              Year
              <input type="number" min="1970" max="2100" required value={form.year} onChange={(event) => setForm({ ...form, year: event.target.value })} className={inputClass} />
            </label>
          </div>
          <label className="block text-xs text-slate-400">
            Spending limit
            <input type="number" min="0.01" step="0.01" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="0.00" className={inputClass} />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-400">
            <input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} className="h-4 w-4 accent-yellow-400" />
            Active (include in dashboard progress)
          </label>
          <button type="submit" disabled={categoriesQuery.isPending || categories.length === 0 || isSaving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50">
            <Plus size={17} />{isSaving ? "Adding budget…" : "Add budget"}
          </button>
        </form>
      </section>
    </div>
  );
}
