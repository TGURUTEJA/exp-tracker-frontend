"use client";

import {
  Category,
  createCategory,
  createBudget,
  deleteCategory,
  deleteBudget,
  GetCategoriesResponse,
  getBudgets,
  getCategories,
  updateCategory,
  updateBudget,
} from "@/app/actions";
import { ErrorMessageExtractor } from "@/Helper/AuthHelper";
import { useDashboardFilters } from "@/context/DashboardFiltersContext";
import type { BudgetPayload } from "@/types/BudgetTypes";
import DeleteConfirmationModal from "@/components/Categories/DeleteConfirmationModal";
import PageHeader from "@/components/UI/PageHeader";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Tag, Trash2, Wallet, X, AlertCircle } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

type CategoryFormState = {
  name: string;
  type: string;
  icon: string;
  color: string;
  budgetAmount: string;
  budgetYear: number;
  budgetMonth: number;
  hasBudget: boolean;
};

const EMPTY_FORM: CategoryFormState = {
  name: "",
  type: "EXPENSE",
  icon: "food",
  color: "red",
  budgetAmount: "",
  budgetYear: new Date().getFullYear(),
  budgetMonth: new Date().getMonth() + 1,
  hasBudget: false,
};

export default function CategoriesPage() {
  const queryClient = useQueryClient();
  const { view } = useDashboardFilters();
  const categoriesQuery = useQuery<GetCategoriesResponse>({
    queryKey: ["categories"],
    queryFn: getCategories,
  });
  const budgetsQuery = useQuery({
    queryKey: ["budgets"],
    queryFn: () => getBudgets(),
  });
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleteLoading, setIsDeleteLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Budget modal state
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetCategory, setBudgetCategory] = useState<Category | null>(null);
  const [budgetAmount, setBudgetAmount] = useState("");
  const [budgetYear, setBudgetYear] = useState(new Date().getFullYear());
  const [budgetMonth, setBudgetMonth] = useState(new Date().getMonth() + 1);
  const [isBudgetSaving, setIsBudgetSaving] = useState(false);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);

  const categoriesResponse = categoriesQuery.data;
  const allCategories =
    categoriesResponse && !categoriesResponse.error
      ? categoriesResponse.data ?? []
      : [];
  const categoriesErrorMessage = categoriesQuery.isError
    ? categoriesQuery.error.message
    : categoriesResponse?.error
      ? categoriesResponse.message || "Could not load categories."
      : null;

  // Filter categories by TopBar "type" (all/income/expense)
  const categories = useMemo(() => {
    if (view === "all") return allCategories;
    return allCategories.filter((cat) =>
      cat.type?.toLowerCase() === view?.toLowerCase()
    );
  }, [allCategories, view]);

  const budgets = Array.isArray(budgetsQuery.data) ? budgetsQuery.data : [];

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingCategoryId(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSaving(true);

    try {
      const categoryResponse = editingCategoryId
        ? await updateCategory({
            id: Number(editingCategoryId),
            name: form.name,
            type: form.type,
            icon: form.icon,
            color: form.color,
          })
        : await createCategory({
            name: form.name,
            type: form.type,
            icon: form.icon,
            color: form.color,
          });

      if (categoryResponse && (typeof categoryResponse === "string" || categoryResponse.error)) {
        throw new Error(ErrorMessageExtractor(categoryResponse));
      }

      // Create budget if enabled and not editing
      if (!editingCategoryId && form.hasBudget && form.budgetAmount) {
        // Get the newly created category ID
        const newCategories = await getCategories();
        const newCategory = newCategories.data?.find(
          (c) => c.name === form.name && c.type === form.type
        );

        if (newCategory) {
          await createBudget({
            categoryId: Number(newCategory.id),
            year: form.budgetYear,
            month: form.budgetMonth,
            amount: Number(form.budgetAmount),
            isActive: true,
            type: form.type,
          });
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      await queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setSuccessMessage(
        editingCategoryId ? "Category updated." : "Category created."
      );
      resetForm();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Category could not be saved."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (category: Category) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingCategoryId(category.id);
    // Convert legacy types to new INCOME/EXPENSE
    const normalizedType =
      category.type === "INCOME" ? "INCOME" : "EXPENSE";
    setForm({
      name: category.name,
      type: normalizedType,
      icon: category.icon || "food",
      color: category.color || "red",
      budgetAmount: "",
      budgetYear: new Date().getFullYear(),
      budgetMonth: new Date().getMonth() + 1,
      hasBudget: false,
    });
  };

  const openBudgetModal = (category: Category) => {
    setBudgetCategory(category);

    // Check for existing budget for current month/year
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth() + 1;
    const existingBudget = budgets.find(
      (b) =>
        b.categoryId === Number(category.id) &&
        b.year === currentYear &&
        b.month === currentMonth
    );

    if (existingBudget) {
      setBudgetAmount(String(existingBudget.amount));
      setBudgetYear(existingBudget.year);
      setBudgetMonth(existingBudget.month);
      setEditingBudgetId(existingBudget.id);
    } else {
      setBudgetAmount("");
      setBudgetYear(currentYear);
      setBudgetMonth(currentMonth);
      setEditingBudgetId(null);
    }

    setBudgetModalOpen(true);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const closeBudgetModal = () => {
    setBudgetModalOpen(false);
    setBudgetCategory(null);
    setBudgetAmount("");
    setEditingBudgetId(null);
  };

  const handleBudgetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!budgetCategory) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsBudgetSaving(true);

    const payload: BudgetPayload = {
      categoryId: Number(budgetCategory.id),
      year: budgetYear,
      month: budgetMonth,
      amount: Number(budgetAmount),
      isActive: true,
      type: budgetCategory.type,
    };

    try {
      const response = editingBudgetId
        ? await updateBudget(editingBudgetId, payload)
        : await createBudget(payload);
      if (response.error) {
        throw new Error(response.message || "Budget could not be saved");
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
      setSuccessMessage(
        editingBudgetId
          ? `Budget updated for ${budgetCategory.name}.`
          : `Budget created for ${budgetCategory.name}.`
      );
      closeBudgetModal();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Budget could not be saved."
      );
    } finally {
      setIsBudgetSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!categoryToDelete) return;
    setIsDeleteLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await deleteCategory(Number(categoryToDelete.id));
      if (response && (typeof response === "string" || response.error)) {
        throw new Error(ErrorMessageExtractor(response));
      }

      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      if (editingCategoryId === categoryToDelete.id) resetForm();
      setCategoryToDelete(null);
      setSuccessMessage("Category deleted.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Category could not be deleted."
      );
    } finally {
      setIsDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-3 pb-3 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:overflow-hidden xl:pb-0">
      <PageHeader title="Categories" />

      {(errorMessage || successMessage) && (
        <div
          role={errorMessage ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${
            errorMessage
              ? "border-red-500/30 bg-red-950/30 text-red-200"
              : "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <span>{errorMessage || successMessage}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => {
                setErrorMessage(null);
                setSuccessMessage(null);
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_18rem] xl:grid-rows-[minmax(0,1fr)]">
        <section className="min-w-0 space-y-3 xl:flex xl:min-h-0 xl:flex-col">
          <div className="rounded-xl border border-white/10 bg-[#0b1220] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white">Categories</h2>
              <span
                aria-live="polite"
                aria-label={
                  categoriesQuery.isPending
                    ? "Loading category count"
                    : categoriesErrorMessage
                      ? "Category count unavailable"
                      : `Total categories: ${categories.length}`
                }
                className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300"
              >
                {categoriesQuery.isPending
                  ? "…"
                  : categoriesErrorMessage
                    ? "—"
                    : `Total: ${categories.length}`}
              </span>
            </div>
          </div>

          {categoriesQuery.isPending ? (
            <div
              role="status"
              className="rounded-xl border border-white/10 bg-[#0b1220] p-5 text-center text-sm text-slate-400"
            >
              Loading categories…
            </div>
          ) : categoriesErrorMessage ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 rounded-xl border border-red-500/20 bg-red-950/30 p-5 text-sm text-red-200"
            >
              <span>{categoriesErrorMessage}</span>
              <button
                type="button"
                onClick={() => void categoriesQuery.refetch()}
                className="font-semibold underline"
              >
                Retry
              </button>
            </div>
          ) : categories.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#0b1220] p-6 text-center">
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-yellow-400/10 text-yellow-300">
                <Tag size={20} />
              </span>
              <p className="mt-3 font-medium text-white">No categories yet</p>
              <p className="mt-1 text-sm text-slate-400">
                Add your first category to organize transactions and budgets.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0b1220] xl:flex xl:min-h-0 xl:flex-1 xl:flex-col">
              <div className="overflow-x-auto xl:min-h-0 xl:flex-1 xl:overflow-auto">
                <table
                  aria-label="All categories"
                  className="w-full min-w-[560px] text-left text-sm"
                >
                  <thead className="sticky top-0 z-10 bg-[#0d1524] text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Category
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Type
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {categories.map((category) => (
                      <tr key={category.id} className="text-slate-300">
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-white">
                            {category.name}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {category.icon || "No icon"} · {category.color || "No color"}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                              category.type === "INCOME"
                                ? "bg-emerald-400/10 text-emerald-300"
                                : category.type === "EXPENSE"
                                  ? "bg-amber-400/10 text-amber-300"
                                  : "bg-sky-400/10 text-sky-300"
                            }`}
                          >
                            {category.type}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openBudgetModal(category)}
                              aria-label={`${category.budgetId ? "Update" : "Add"} budget for ${category.name}`}
                              className={`rounded-md p-2 ${category.budgetId ? "text-emerald-400 hover:bg-emerald-950/50 hover:text-emerald-300" : "text-slate-400 hover:bg-emerald-950/50 hover:text-emerald-300"}`}
                              title={category.budgetId ? "Update budget" : "Add budget"}
                            >
                              <Wallet size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(category)}
                              aria-label={`Edit ${category.name}`}
                              className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-yellow-300"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCategoryToDelete(category)}
                              aria-label={`Delete ${category.name}`}
                              className="rounded-md p-2 text-slate-400 hover:bg-red-950/50 hover:text-red-300"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <section className="h-fit rounded-xl border border-white/10 bg-[#0b1220] p-4 xl:h-full xl:min-h-0 xl:overflow-y-auto">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-400/10 text-yellow-300">
              {editingCategoryId ? <Pencil size={18} /> : <Plus size={19} />}
            </span>
            <div>
              <h2 className="font-semibold text-white">
                {editingCategoryId ? "Edit category" : "Add category"}
              </h2>
              <p className="text-xs text-slate-500">
                Use categories to organize your activity.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block text-xs text-slate-400">
              Category name
              <input
                type="text"
                required
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. Food, Rent, Utilities"
                className={inputClass}
              />
            </label>

            <label className="block text-xs text-slate-400">
              Category type
              <select
                value={form.type}
                onChange={(event) =>
                  setForm({ ...form, type: event.target.value })
                }
                className={inputClass}
              >
                <option value="INCOME">Income</option>
                <option value="EXPENSE">Expense</option>
              </select>
            </label>

            <label className="block text-xs text-slate-400">
              Icon
              <input
                type="text"
                required
                value={form.icon}
                onChange={(event) =>
                  setForm({ ...form, icon: event.target.value })
                }
                placeholder="e.g. food, home, car"
                className={inputClass}
              />
            </label>

            <label className="block text-xs text-slate-400">
              Color
              <input
                type="text"
                required
                value={form.color}
                onChange={(event) =>
                  setForm({ ...form, color: event.target.value })
                }
                placeholder="e.g. red, blue, green"
                className={inputClass}
              />
            </label>

            {/* Budget section - only for new categories */}
            {!editingCategoryId && (
              <div className="border-t border-white/10 pt-3">
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={form.hasBudget}
                    onChange={(e) =>
                      setForm({ ...form, hasBudget: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-white/10 bg-slate-900 text-yellow-400 focus:ring-yellow-400/50"
                  />
                  Set budget for this category
                </label>

                {form.hasBudget && (
                  <div className="mt-3 space-y-3">
                    <label className="block text-xs text-slate-400">
                      Budget Amount
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={form.budgetAmount}
                        onChange={(e) =>
                          setForm({ ...form, budgetAmount: e.target.value })
                        }
                        placeholder="0.00"
                        className={inputClass}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs text-slate-400">
                        Month
                        <select
                          value={form.budgetMonth}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              budgetMonth: Number(e.target.value),
                            })
                          }
                          className={inputClass}
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map(
                            (m) => (
                              <option key={m} value={m}>
                                {new Date(2000, m - 1).toLocaleString("default", {
                                  month: "long",
                                })}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                      <label className="block text-xs text-slate-400">
                        Year
                        <input
                          type="number"
                          min={2000}
                          max={2100}
                          value={form.budgetYear}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              budgetYear: Number(e.target.value),
                            })
                          }
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={isSaving}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editingCategoryId ? <Pencil size={15} /> : <Plus size={17} />}
                {isSaving
                  ? "Saving…"
                  : editingCategoryId
                    ? "Save changes"
                    : "Add category"}
              </button>
              {editingCategoryId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-white/10 px-3 text-sm text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      </div>

      <DeleteConfirmationModal
        open={!!categoryToDelete}
        onClose={() => setCategoryToDelete(null)}
        onConfirm={handleDeleteConfirm}
        categoryName={categoryToDelete?.name || ""}
        loading={isDeleteLoading}
      />

      {/* Budget Modal */}
      {budgetModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/10 bg-[#0b1220] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-semibold text-white">
                {editingBudgetId ? "Update" : "Create"} Budget for {budgetCategory?.name}
              </h3>
              <button
                type="button"
                onClick={closeBudgetModal}
                className="text-slate-400 hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-400">
              {editingBudgetId
                ? "Update the budget amount for this category. You can modify the budget for any month/year."
                : "Create a spending limit for this category. You can create budgets for different months."}
            </p>
            <form onSubmit={handleBudgetSubmit} className="space-y-4">
              <label className="block text-xs text-slate-400">
                Amount
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="0.00"
                  className={inputClass}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-slate-400">
                  Month
                  <select
                    value={budgetMonth}
                    onChange={(e) => setBudgetMonth(Number(e.target.value))}
                    className={inputClass}
                  >
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>
                        {new Date(2000, m - 1).toLocaleString("default", {
                          month: "long",
                        })}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-slate-400">
                  Year
                  <input
                    type="number"
                    min={2000}
                    max={2100}
                    value={budgetYear}
                    onChange={(e) => setBudgetYear(Number(e.target.value))}
                    className={inputClass}
                  />
                </label>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isBudgetSaving || !budgetAmount}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Wallet size={17} />
                  {isBudgetSaving
                    ? "Saving…"
                    : editingBudgetId
                    ? "Update Budget"
                    : "Create Budget"}
                </button>
                <button
                  type="button"
                  onClick={closeBudgetModal}
                  className="rounded-lg border border-white/10 px-4 text-sm text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none transition focus:border-yellow-400/70";
