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
  getTransactions,
  updateCategory,
  updateBudget,
} from "@/app/actions";
import { ErrorMessageExtractor } from "@/Helper/AuthHelper";
import { useDashboardFilters } from "@/context/DashboardFiltersContext";
import type { BudgetPayload, BudgetRecord } from "@/types/BudgetTypes";
import type { TransactionRecord } from "@/types/TransactionTypes";
import DeleteConfirmationModal from "@/components/Categories/DeleteConfirmationModal";
import PageHeader from "@/components/UI/PageHeader";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Pencil,
  Plus,
  Tag,
  Trash2,
  Wallet,
  X,
  ChevronDown,
  ChevronUp,
  PieChart,
} from "lucide-react";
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

type BudgetFormState = {
  categoryId: string;
  amount: string;
  year: number;
  month: number;
  isActive: boolean;
};

const EMPTY_CATEGORY_FORM: CategoryFormState = {
  name: "",
  type: "EXPENSE",
  icon: "food",
  color: "red",
  budgetAmount: "",
  budgetYear: new Date().getFullYear(),
  budgetMonth: new Date().getMonth() + 1,
  hasBudget: false,
};

const EMPTY_BUDGET_FORM: BudgetFormState = {
  categoryId: "",
  amount: "",
  year: new Date().getFullYear(),
  month: new Date().getMonth() + 1,
  isActive: true,
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const COLOR_CLASSES: Record<string, string> = {
  red: "bg-red-500",
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  yellow: "bg-yellow-500",
  purple: "bg-purple-500",
  pink: "bg-pink-500",
  orange: "bg-orange-500",
  cyan: "bg-cyan-500",
  slate: "bg-slate-500",
};

export default function CategoryBudgetPage() {
  const queryClient = useQueryClient();
  const { view } = useDashboardFilters();

  // Queries
  const categoriesQuery = useQuery<GetCategoriesResponse>({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const budgetsQuery = useQuery({
    queryKey: ["budgets"],
    queryFn: () => getBudgets(),
  });

  const transactionsQuery = useQuery({
    queryKey: ["transactions"],
    queryFn: () => getTransactions(),
  });

  // Form states
  const [categoryForm, setCategoryForm] = useState<CategoryFormState>(EMPTY_CATEGORY_FORM);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);

  // Budget modal state
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetForm, setBudgetForm] = useState<BudgetFormState>(EMPTY_BUDGET_FORM);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [budgetCategory, setBudgetCategory] = useState<Category | null>(null);

  // UI state
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isBudgetSaving, setIsBudgetSaving] = useState(false);
  const [isDeleteLoading, setIsDeleteLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Derived data
  const categoriesResponse = categoriesQuery.data;
  const allCategories =
    categoriesResponse && !categoriesResponse.error
      ? categoriesResponse.data ?? []
      : [];

  const budgets = Array.isArray(budgetsQuery.data) ? budgetsQuery.data : [];
  const transactions = Array.isArray(transactionsQuery.data)
    ? transactionsQuery.data
    : [];

  // Filter categories by type
  const categories = useMemo(() => {
    if (view === "all") return allCategories;
    return allCategories.filter(
      (cat) => cat.type?.toLowerCase() === view?.toLowerCase()
    );
  }, [allCategories, view]);

  // Get budgets for a category
  const getCategoryBudgets = (categoryId: string): BudgetRecord[] => {
    return budgets
      .filter((b) => String(b.categoryId) === categoryId)
      .sort((a, b) => b.year * 100 + b.month - (a.year * 100 + a.month));
  };

  // Calculate spent amount for a category in a specific month/year
  const calculateSpent = (
    categoryId: string,
    year: number,
    month: number,
    type: string
  ): number => {
    const isIncome = type.toUpperCase() === "INCOME";
    return transactions
      .filter((t) => {
        const tDate = new Date(t.transactionDate);
        return (
          String(t.categoryId) === categoryId &&
          tDate.getFullYear() === year &&
          tDate.getMonth() + 1 === month &&
          (isIncome ? t.amount > 0 : t.amount < 0)
        );
      })
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
  };

  // Toggle category expansion
  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  };

  // Reset forms
  const resetCategoryForm = () => {
    setCategoryForm(EMPTY_CATEGORY_FORM);
    setEditingCategoryId(null);
  };

  const resetBudgetForm = () => {
    setBudgetForm(EMPTY_BUDGET_FORM);
    setEditingBudgetId(null);
    setBudgetCategory(null);
  };

  // Category form handlers
  const handleCategorySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSaving(true);

    try {
      const categoryResponse = editingCategoryId
        ? await updateCategory({
            id: Number(editingCategoryId),
            name: categoryForm.name,
            type: categoryForm.type,
            icon: categoryForm.icon,
            color: categoryForm.color,
          })
        : await createCategory({
            name: categoryForm.name,
            type: categoryForm.type,
            icon: categoryForm.icon,
            color: categoryForm.color,
          });

      if (
        categoryResponse &&
        (typeof categoryResponse === "string" || categoryResponse.error)
      ) {
        throw new Error(ErrorMessageExtractor(categoryResponse));
      }

      // Create budget if enabled and not editing
      if (!editingCategoryId && categoryForm.hasBudget && categoryForm.budgetAmount) {
        const newCategories = await getCategories();
        const newCategory = newCategories.data?.find(
          (c) => c.name === categoryForm.name && c.type === categoryForm.type
        );

        if (newCategory) {
          await createBudget({
            categoryId: Number(newCategory.id),
            year: categoryForm.budgetYear,
            month: categoryForm.budgetMonth,
            amount: Number(categoryForm.budgetAmount),
            isActive: true,
            type: categoryForm.type,
          });
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      await queryClient.invalidateQueries({ queryKey: ["budgets"] });
      setSuccessMessage(
        editingCategoryId ? "Category updated." : "Category created."
      );
      resetCategoryForm();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Category could not be saved."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditCategory = (category: Category) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingCategoryId(category.id);
    const normalizedType = category.type === "INCOME" ? "INCOME" : "EXPENSE";
    setCategoryForm({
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
      await queryClient.invalidateQueries({ queryKey: ["budgets"] });
      if (editingCategoryId === categoryToDelete.id) resetCategoryForm();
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

  // Budget handlers
  const openBudgetModal = (category: Category, existingBudget?: BudgetRecord) => {
    setBudgetCategory(category);
    setErrorMessage(null);
    setSuccessMessage(null);

    if (existingBudget) {
      setBudgetForm({
        categoryId: String(existingBudget.categoryId),
        amount: String(existingBudget.amount),
        year: existingBudget.year,
        month: existingBudget.month,
        isActive: existingBudget.isActive !== false,
      });
      setEditingBudgetId(existingBudget.id);
    } else {
      setBudgetForm({
        categoryId: category.id,
        amount: "",
        year: new Date().getFullYear(),
        month: new Date().getMonth() + 1,
        isActive: true,
      });
      setEditingBudgetId(null);
    }

    setBudgetModalOpen(true);
  };

  const closeBudgetModal = () => {
    setBudgetModalOpen(false);
    resetBudgetForm();
  };

  const handleBudgetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!budgetCategory) return;

    setErrorMessage(null);
    setSuccessMessage(null);
    setIsBudgetSaving(true);

    const payload: BudgetPayload = {
      categoryId: Number(budgetForm.categoryId),
      year: budgetForm.year,
      month: budgetForm.month,
      amount: Number(budgetForm.amount),
      isActive: budgetForm.isActive,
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

  const handleDeleteBudget = async (budget: BudgetRecord) => {
    if (!window.confirm("Delete this budget?")) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const response = await deleteBudget(budget.id);
      if (response.error || !response.data) {
        throw new Error(response.message || "Budget could not be deleted");
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["budgets"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);

      setSuccessMessage("Budget deleted.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Budget could not be deleted."
      );
    }
  };

  return (
    <div className="space-y-3 pb-3 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:overflow-hidden xl:pb-0">
      <PageHeader title="Categories & Budgets" />

      {/* Messages */}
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

      <div className="grid gap-3 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_20rem] xl:grid-rows-[minmax(0,1fr)]">
        {/* Left Panel - Category List with Budgets */}
        <section className="min-w-0 space-y-3 xl:flex xl:min-h-0 xl:flex-col">
          {/* Stats Header */}
          <div className="rounded-xl border border-white/10 bg-[#0b1220] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-white">
                Categories
              </h2>
              <span
                aria-live="polite"
                className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300"
              >
                {categoriesQuery.isPending
                  ? "…"
                  : `Total: ${categories.length}`}
              </span>
              <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300">
                {budgetsQuery.isPending
                  ? "…"
                  : `Budgets: ${budgets.length}`}
              </span>
            </div>
          </div>

          {/* Categories List */}
          {categoriesQuery.isPending ? (
            <div className="rounded-xl border border-white/10 bg-[#0b1220] p-5 text-center text-sm text-slate-400">
              Loading categories…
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
            <div className="space-y-2 overflow-y-auto">
              {categories.map((category) => {
                const isExpanded = expandedCategories.has(category.id);
                const categoryBudgets = getCategoryBudgets(category.id);
                const colorClass = COLOR_CLASSES[category.color || "slate"];

                return (
                  <div
                    key={category.id}
                    className="overflow-hidden rounded-xl border border-white/10 bg-[#0b1220]"
                  >
                    {/* Category Header */}
                    <div className="flex items-center gap-3 p-3">
                      {/* Icon/Color Indicator */}
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${colorClass} text-white`}
                      >
                        <span className="text-xs font-bold uppercase">
                          {category.icon?.slice(0, 2) || "?"}
                        </span>
                      </div>

                      {/* Category Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-medium text-white">
                            {category.name}
                          </h3>
                          <span
                            className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                              category.type === "INCOME"
                                ? "bg-emerald-400/10 text-emerald-300"
                                : "bg-amber-400/10 text-amber-300"
                            }`}
                          >
                            {category.type}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {category.icon} · {category.color}
                        </p>
                      </div>

                      {/* Budget Badge */}
                      {categoryBudgets.length > 0 && (
                        <div className="hidden shrink-0 sm:block">
                          <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">
                            {categoryBudgets.length} budget
                            {categoryBudgets.length > 1 ? "s" : ""}
                          </span>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openBudgetModal(category)}
                          aria-label={`Add budget for ${category.name}`}
                          className="rounded-md p-2 text-slate-400 hover:bg-emerald-950/50 hover:text-emerald-300"
                          title="Add budget"
                        >
                          <Plus size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEditCategory(category)}
                          aria-label={`Edit ${category.name}`}
                          className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-yellow-300"
                          title="Edit category"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCategoryToDelete(category)}
                          aria-label={`Delete ${category.name}`}
                          className="rounded-md p-2 text-slate-400 hover:bg-red-950/50 hover:text-red-300"
                          title="Delete category"
                        >
                          <Trash2 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCategory(category.id)}
                          aria-label={isExpanded ? "Collapse" : "Expand"}
                          className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-white"
                          title={isExpanded ? "Collapse" : "Expand"}
                        >
                          {isExpanded ? (
                            <ChevronUp size={18} />
                          ) : (
                            <ChevronDown size={18} />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Budgets */}
                    {isExpanded && (
                      <div className="border-t border-white/10 bg-[#0a0f18]">
                        {categoryBudgets.length === 0 ? (
                          <div className="p-4 text-center text-sm text-slate-500">
                            No budgets set for this category.
                            <button
                              type="button"
                              onClick={() => openBudgetModal(category)}
                              className="ml-2 text-yellow-400 hover:text-yellow-300"
                            >
                              Create one
                            </button>
                          </div>
                        ) : (
                          <div className="divide-y divide-white/5">
                            {categoryBudgets.map((budget) => {
                              const spent = calculateSpent(
                                String(budget.categoryId),
                                budget.year,
                                budget.month,
                                budget.type || category.type
                              );
                              const remaining = Math.max(budget.amount - spent, 0);
                              const utilization =
                                budget.amount > 0
                                  ? (spent / budget.amount) * 100
                                  : 0;
                              const isOverBudget = spent > budget.amount;

                              return (
                                <div
                                  key={budget.id}
                                  className="p-3 hover:bg-white/[0.02]"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                      {/* Period and Status */}
                                      <div className="mb-2 flex items-center gap-2">
                                        <span className="text-sm font-medium text-white">
                                          {MONTHS[budget.month - 1]} {budget.year}
                                        </span>
                                        <span
                                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                            budget.isActive === false
                                              ? "bg-slate-700/60 text-slate-300"
                                              : "bg-emerald-400/10 text-emerald-300"
                                          }`}
                                        >
                                          {budget.isActive === false
                                            ? "Paused"
                                            : "Active"}
                                        </span>
                                      </div>

                                      {/* Budget Stats */}
                                      <div className="grid grid-cols-3 gap-2 text-center">
                                        <div>
                                          <p className="text-xs text-slate-500">
                                            Budget
                                          </p>
                                          <p className="font-medium text-slate-200">
                                            {formatCurrency(budget.amount)}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-xs text-slate-500">
                                            Spent
                                          </p>
                                          <p
                                            className={`font-medium ${
                                              isOverBudget
                                                ? "text-red-400"
                                                : "text-slate-200"
                                            }`}
                                          >
                                            {formatCurrency(spent)}
                                          </p>
                                        </div>
                                        <div>
                                          <p className="text-xs text-slate-500">
                                            Remaining
                                          </p>
                                          <p
                                            className={`font-medium ${
                                              remaining === 0
                                                ? "text-amber-400"
                                                : "text-emerald-400"
                                            }`}
                                          >
                                            {formatCurrency(remaining)}
                                          </p>
                                        </div>
                                      </div>

                                      {/* Progress Bar */}
                                      <div className="mt-3">
                                        <div className="mb-1 flex items-center justify-between text-xs">
                                          <span
                                            className={`${
                                              isOverBudget
                                                ? "text-red-400"
                                                : utilization > 80
                                                ? "text-amber-400"
                                                : "text-emerald-400"
                                            }`}
                                          >
                                            {isOverBudget
                                              ? "Over budget!"
                                              : `${Math.round(utilization)}% used`}
                                          </span>
                                          <span className="text-slate-500">
                                            {formatCurrency(spent)} /{" "}
                                            {formatCurrency(budget.amount)}
                                          </span>
                                        </div>
                                        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                                          <div
                                            className={`h-full rounded-full transition-all ${
                                              isOverBudget
                                                ? "bg-red-500"
                                                : utilization > 80
                                                ? "bg-amber-500"
                                                : "bg-emerald-500"
                                            }`}
                                            style={{
                                              width: `${Math.min(
                                                utilization,
                                                100
                                              )}%`,
                                            }}
                                          />
                                        </div>
                                      </div>
                                    </div>

                                    {/* Budget Actions */}
                                    <div className="flex shrink-0 flex-col gap-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openBudgetModal(category, budget)
                                        }
                                        aria-label={`Edit budget for ${MONTHS[budget.month - 1]} ${budget.year}`}
                                        className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-yellow-300"
                                        title="Edit budget"
                                      >
                                        <Pencil size={14} />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteBudget(budget)}
                                        aria-label={`Delete budget for ${MONTHS[budget.month - 1]} ${budget.year}`}
                                        className="rounded-md p-2 text-slate-400 hover:bg-red-950/50 hover:text-red-300"
                                        title="Delete budget"
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Panel - Category Form */}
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

          <form onSubmit={handleCategorySubmit} className="space-y-3">
            <label className="block text-xs text-slate-400">
              Category name
              <input
                type="text"
                required
                value={categoryForm.name}
                onChange={(event) =>
                  setCategoryForm({ ...categoryForm, name: event.target.value })
                }
                placeholder="e.g. Food, Rent, Utilities"
                className={inputClass}
              />
            </label>

            <label className="block text-xs text-slate-400">
              Category type
              <select
                value={categoryForm.type}
                onChange={(event) =>
                  setCategoryForm({ ...categoryForm, type: event.target.value })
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
                value={categoryForm.icon}
                onChange={(event) =>
                  setCategoryForm({ ...categoryForm, icon: event.target.value })
                }
                placeholder="e.g. food, home, car"
                className={inputClass}
              />
            </label>

            <label className="block text-xs text-slate-400">
              Color
              <select
                value={categoryForm.color}
                onChange={(event) =>
                  setCategoryForm({ ...categoryForm, color: event.target.value })
                }
                className={inputClass}
              >
                <option value="red">Red</option>
                <option value="blue">Blue</option>
                <option value="green">Green</option>
                <option value="yellow">Yellow</option>
                <option value="purple">Purple</option>
                <option value="pink">Pink</option>
                <option value="orange">Orange</option>
                <option value="cyan">Cyan</option>
                <option value="slate">Slate</option>
              </select>
            </label>

            {/* Budget section - only for new categories */}
            {!editingCategoryId && (
              <div className="border-t border-white/10 pt-3">
                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={categoryForm.hasBudget}
                    onChange={(e) =>
                      setCategoryForm({
                        ...categoryForm,
                        hasBudget: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-white/10 bg-slate-900 text-yellow-400 focus:ring-yellow-400/50"
                  />
                  Set initial budget for this category
                </label>

                {categoryForm.hasBudget && (
                  <div className="mt-3 space-y-3">
                    <label className="block text-xs text-slate-400">
                      Budget Amount
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={categoryForm.budgetAmount}
                        onChange={(e) =>
                          setCategoryForm({
                            ...categoryForm,
                            budgetAmount: e.target.value,
                          })
                        }
                        placeholder="0.00"
                        className={inputClass}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-xs text-slate-400">
                        Month
                        <select
                          value={categoryForm.budgetMonth}
                          onChange={(e) =>
                            setCategoryForm({
                              ...categoryForm,
                              budgetMonth: Number(e.target.value),
                            })
                          }
                          className={inputClass}
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map(
                            (m) => (
                              <option key={m} value={m}>
                                {new Date(2000, m - 1).toLocaleString(
                                  "default",
                                  {
                                    month: "short",
                                  }
                                )}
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
                          value={categoryForm.budgetYear}
                          onChange={(e) =>
                            setCategoryForm({
                              ...categoryForm,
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
                {editingCategoryId ? (
                  <Pencil size={15} />
                ) : (
                  <Plus size={17} />
                )}
                {isSaving
                  ? "Saving…"
                  : editingCategoryId
                  ? "Save changes"
                  : "Add category"}
              </button>
              {editingCategoryId !== null && (
                <button
                  type="button"
                  onClick={resetCategoryForm}
                  className="rounded-lg border border-white/10 px-3 text-sm text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Quick Stats */}
          <div className="mt-6 border-t border-white/10 pt-4">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-medium text-white">
              <PieChart size={16} className="text-slate-400" />
              Quick Stats
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-slate-900/50 p-3 text-center">
                <p className="text-lg font-bold text-white">
                  {categories.length}
                </p>
                <p className="text-xs text-slate-500">Categories</p>
              </div>
              <div className="rounded-lg bg-slate-900/50 p-3 text-center">
                <p className="text-lg font-bold text-white">{budgets.length}</p>
                <p className="text-xs text-slate-500">Budgets</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Delete Confirmation Modal */}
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
          <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#0b1220] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                    COLOR_CLASSES[budgetCategory?.color || "slate"]
                  } text-white`}
                >
                  <span className="text-xs font-bold uppercase">
                    {budgetCategory?.icon?.slice(0, 2) || "?"}
                  </span>
                </span>
                <div>
                  <h3 className="font-semibold text-white">
                    {editingBudgetId ? "Update" : "Create"} Budget
                  </h3>
                  <p className="text-xs text-slate-400">
                    {budgetCategory?.name}
                  </p>
                </div>
              </div>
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
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-slate-400">
                  Month
                  <select
                    value={budgetForm.month}
                    onChange={(e) =>
                      setBudgetForm({
                        ...budgetForm,
                        month: Number(e.target.value),
                      })
                    }
                    className={inputClass}
                  >
                    {MONTHS.map((month, index) => (
                      <option key={month} value={index + 1}>
                        {month}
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
                    value={budgetForm.year}
                    onChange={(e) =>
                      setBudgetForm({
                        ...budgetForm,
                        year: Number(e.target.value),
                      })
                    }
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="block text-xs text-slate-400">
                Budget Amount
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={budgetForm.amount}
                  onChange={(e) =>
                    setBudgetForm({ ...budgetForm, amount: e.target.value })
                  }
                  placeholder="0.00"
                  className={inputClass}
                />
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={budgetForm.isActive}
                  onChange={(e) =>
                    setBudgetForm({
                      ...budgetForm,
                      isActive: e.target.checked,
                    })
                  }
                  className="h-4 w-4 rounded border-white/10 bg-slate-900 text-yellow-400 focus:ring-yellow-400/50"
                />
                Active (include in dashboard progress)
              </label>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={isBudgetSaving || !budgetForm.amount}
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
