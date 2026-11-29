"use client";

import {
  createTransaction,
  deleteTransaction,
  getAccountdata,
  getCategories,
  getTransactions,
  updateTransaction,
} from "@/app/actions";
import type {
  TransactionFilters,
  TransactionPayload,
  TransactionRecord,
} from "@/types/TransactionTypes";
import type { AccountDetails } from "@/types/AccountTyes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Pencil, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type FormState = {
  accountId: string;
  categoryId: string;
  amount: string;
  kind: "expense" | "income";
  created: string;
  description: string;
};

const EMPTY_FORM: FormState = {
  accountId: "",
  categoryId: "",
  amount: "",
  kind: "expense",
  created: toDateTimeInput(new Date()),
  description: "",
};

const EMPTY_ACCOUNTS: AccountDetails[] = [];
const EMPTY_TRANSACTIONS: TransactionRecord[] = [];

export default function TransactionsPage() {
  const queryClient = useQueryClient();
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [accountFilter, setAccountFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | FormState["kind"]>("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const filters = useMemo<TransactionFilters>(
    () => ({
      startDate: startDate ? `${startDate}T00:00:00` : undefined,
      endDate: endDate ? `${endDate}T23:59:59.999999999` : undefined,
      accountId: accountFilter ? Number(accountFilter) : undefined,
      categoryId: categoryFilter ? Number(categoryFilter) : undefined,
    }),
    [accountFilter, categoryFilter, endDate, startDate]
  );
  const transactionQuery = useQuery({
    queryKey: ["transactions", filters],
    queryFn: () => getTransactions(filters),
  });
  const accountsQuery = useQuery({
    queryKey: ["AccountSummary"],
    queryFn: getAccountdata,
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const accounts = accountsQuery.data?.data?.accountDetailsList ?? EMPTY_ACCOUNTS;
  const categories =
    categoriesQuery.data && !categoriesQuery.data.error
      ? categoriesQuery.data.data ?? []
      : [];
  const transactions = transactionQuery.data ?? EMPTY_TRANSACTIONS;
  const amountRangeMax = useMemo(
    () =>
      Math.max(
        1,
        transactions.reduce(
          (highestAmount, transaction) => Math.max(highestAmount, transaction.amount),
          0
        )
      ),
    [transactions]
  );
  const minimumSliderValue = Math.min(
    amountRangeMax,
    Math.max(0, minAmount === "" ? 0 : Number(minAmount))
  );
  const maximumSliderValue = Math.max(
    minimumSliderValue,
    Math.min(
      amountRangeMax,
      maxAmount === "" ? amountRangeMax : Number(maxAmount)
    )
  );

  useEffect(() => {
    if (transactionQuery.isPending || transactionQuery.isError) return;
    if (minAmount !== "" && Number(minAmount) > amountRangeMax) {
      setMinAmount(String(amountRangeMax));
    }
    if (maxAmount !== "" && Number(maxAmount) > amountRangeMax) {
      setMaxAmount("");
    }
  }, [
    amountRangeMax,
    maxAmount,
    minAmount,
    transactionQuery.isError,
    transactionQuery.isPending,
  ]);

  const listedTransactions = useMemo(() => {
    const minimumAmount = minAmount === "" ? null : Number(minAmount);
    const maximumAmount = maxAmount === "" ? null : Number(maxAmount);

    return transactions.filter((transaction) => {
      const account = accounts.find(
        (account) => Number(account.id) === transaction.accountId
      );
      const isIncome = isIncomeTransaction(transaction, account);

      if (typeFilter !== "all" && (isIncome ? "income" : "expense") !== typeFilter) {
        return false;
      }
      if (
        minimumAmount !== null &&
        Number.isFinite(minimumAmount) &&
        transaction.amount < minimumAmount
      ) {
        return false;
      }
      if (
        maximumAmount !== null &&
        Number.isFinite(maximumAmount) &&
        transaction.amount > maximumAmount
      ) {
        return false;
      }
      return true;
    });
  }, [accounts, maxAmount, minAmount, transactions, typeFilter]);

  const netTotal = useMemo(
    () =>
      listedTransactions.reduce((total, transaction) => {
        const account = accounts.find(
          (account) => Number(account.id) === transaction.accountId
        );
        return total + (isIncomeTransaction(transaction, account)
          ? transaction.amount
          : -transaction.amount);
      }, 0),
    [accounts, listedTransactions]
  );

  const resetForm = () => {
    setForm({ ...EMPTY_FORM, created: toDateTimeInput(new Date()) });
    setEditingId(null);
  };

  const refreshRelatedData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["transactions"] }),
      queryClient.invalidateQueries({ queryKey: ["TransactionHistory"] }),
      queryClient.invalidateQueries({ queryKey: ["AccountSummary"] }),
    ]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const payload: TransactionPayload = {
      accountId: Number(form.accountId),
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      amount: Number(form.amount),
      debitCredit: getBalanceDirection(
        form.kind,
        accounts.find((account) => Number(account.id) === Number(form.accountId))
      ),
      created: form.created,
      description: form.description.trim(),
    };

    try {
      const response = editingId
        ? await updateTransaction(editingId, payload)
        : await createTransaction(payload);
      if (response.error) throw new Error(response.message || "Transaction could not be saved");
      await refreshRelatedData();
      setSuccessMessage(editingId ? "Transaction updated." : "Transaction created.");
      resetForm();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Transaction could not be saved."
      );
    }
  };

  const handleEdit = (transaction: TransactionRecord) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setEditingId(transaction.id);
    const accountType = accounts.find(
      (account) => Number(account.id) === transaction.accountId
    );
    const isIncome = isIncomeTransaction(transaction, accountType);
    setForm({
      accountId: String(transaction.accountId),
      categoryId: transaction.categoryId == null ? "" : String(transaction.categoryId),
      amount: String(transaction.amount),
      kind: isIncome ? "income" : "expense",
      created: transaction.created.slice(0, 16),
      description: transaction.description ?? "",
    });
  };

  const handleDelete = async (transaction: TransactionRecord) => {
    if (!window.confirm("Delete this transaction? This will also update the account balance.")) {
      return;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const response = await deleteTransaction(transaction.id);
      if (response.error || !response.data) {
        throw new Error(response.message || "Transaction could not be deleted");
      }
      await refreshRelatedData();
      if (editingId === transaction.id) resetForm();
      setSuccessMessage("Transaction deleted.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Transaction could not be deleted."
      );
    }
  };

  const accountName = (accountId: number) =>
    accounts.find((account) => Number(account.id) === accountId)?.displayName ??
    `Account #${accountId}`;
  const categoryName = (categoryId: number | null) =>
    categoryId == null
      ? "Uncategorized"
      : categories.find((category) => Number(category.id) === categoryId)?.name ??
        "Uncategorized";

  return (
    <div className="space-y-3 pb-3 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:overflow-hidden xl:pb-0">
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
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-white">Transactions</h2>
                <span
                  aria-live="polite"
                  aria-label={
                    transactionQuery.isPending
                      ? "Loading transaction count"
                      : transactionQuery.isError
                        ? "Transaction count unavailable"
                        : `Total listed: ${listedTransactions.length}`
                  }
                  className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-slate-300"
                >
                  {transactionQuery.isPending
                    ? "…"
                    : transactionQuery.isError
                      ? "—"
                      : `Total: ${listedTransactions.length}`}
                </span>
                <span
                  aria-live="polite"
                  aria-label={
                    transactionQuery.isPending
                      ? "Loading net total"
                      : transactionQuery.isError
                        ? "Net total unavailable"
                        : `Net total after filters: ${formatCurrency(netTotal)}`
                  }
                  className={`whitespace-nowrap rounded-full border border-white/10 px-2 py-0.5 text-[10px] ${
                    netTotal > 0
                      ? "text-emerald-300"
                      : netTotal < 0
                        ? "text-rose-300"
                        : "text-slate-300"
                  }`}
                >
                  Net:{" "}
                  {transactionQuery.isPending
                    ? "…"
                    : transactionQuery.isError
                      ? "—"
                      : formatCurrency(netTotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStartDate("");
                  setEndDate("");
                  setAccountFilter("");
                  setCategoryFilter("");
                  setTypeFilter("all");
                  setMinAmount("");
                  setMaxAmount("");
                }}
                className="text-xs font-medium text-yellow-300 hover:text-yellow-200"
              >
                Clear filters
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              <fieldset className="min-w-0">
                <legend className="text-xs text-slate-400">Date range</legend>
                <div className="mt-1.5 grid min-w-0 grid-cols-2 gap-1.5">
                  <input
                    type="date"
                    aria-label="Start date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className={compactFilterInputClass}
                  />
                  <input
                    type="date"
                    aria-label="End date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    className={compactFilterInputClass}
                  />
                </div>
              </fieldset>
              <label className="text-xs text-slate-400">
                Account
                <select
                  value={accountFilter}
                  onChange={(event) => setAccountFilter(event.target.value)}
                  className={`mt-1.5 ${compactFilterInputClass}`}
                >
                  <option value="">All accounts</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.displayName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-400">
                Category
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  className={`mt-1.5 ${compactFilterInputClass}`}
                >
                  <option value="">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-400">
                Type
                <select
                  value={typeFilter}
                  onChange={(event) => {
                    const value = event.target.value;
                    setTypeFilter(
                      value === "income" || value === "expense" ? value : "all"
                    );
                  }}
                  className={`mt-1.5 ${compactFilterInputClass}`}
                >
                  <option value="all">All types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </label>
              <fieldset className="min-w-0">
                <legend className="text-xs text-slate-400">Amount range</legend>
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span title={formatCurrency(minimumSliderValue)}>
                    Min {formatRangeAmount(minimumSliderValue)}
                  </span>
                  <span title={formatCurrency(maximumSliderValue)}>
                    Max {formatRangeAmount(maximumSliderValue)}
                  </span>
                </div>
                <div className="relative mt-1 h-6">
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-slate-700"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-yellow-400"
                    style={{
                      left: `${(minimumSliderValue / amountRangeMax) * 100}%`,
                      right: `${100 - (maximumSliderValue / amountRangeMax) * 100}%`,
                    }}
                  />
                  <input
                    type="range"
                    min="0"
                    max={amountRangeMax}
                    step="0.01"
                    aria-label="Minimum amount"
                    value={minimumSliderValue}
                    onChange={(event) => {
                      const nextMinimum = Math.min(
                        Number(event.target.value),
                        maximumSliderValue
                      );
                      setMinAmount(nextMinimum === 0 ? "" : String(nextMinimum));
                    }}
                    disabled={transactions.length === 0}
                    className="transaction-range-thumb z-20"
                  />
                  <input
                    type="range"
                    min="0"
                    max={amountRangeMax}
                    step="0.01"
                    aria-label="Maximum amount"
                    value={maximumSliderValue}
                    onChange={(event) => {
                      const nextMaximum = Math.max(
                        Number(event.target.value),
                        minimumSliderValue
                      );
                      setMaxAmount(
                        nextMaximum >= amountRangeMax ? "" : String(nextMaximum)
                      );
                    }}
                    disabled={transactions.length === 0}
                    className="transaction-range-thumb z-10"
                  />
                </div>
              </fieldset>
            </div>
          </div>

          {transactionQuery.isPending ? (
            <div role="status" className="rounded-xl border border-white/10 bg-[#0b1220] p-5 text-center text-sm text-slate-400">
              Loading transactions…
            </div>
          ) : transactionQuery.isError ? (
            <div role="alert" className="flex items-center justify-between gap-4 rounded-xl border border-red-500/20 bg-red-950/30 p-5 text-sm text-red-200">
              <span>{transactionQuery.error.message || "Could not load transactions."}</span>
              <button type="button" onClick={() => void transactionQuery.refetch()} className="font-semibold underline">
                Retry
              </button>
            </div>
          ) : listedTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-[#0b1220] p-6 text-center">
              <p className="font-medium text-white">
                {transactions.length === 0
                  ? "No transactions found"
                  : "No transactions match these filters"}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Add your first transaction or adjust the selected filters.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0b1220] xl:flex xl:min-h-0 xl:flex-1 xl:flex-col">
              <div className="overflow-x-auto xl:min-h-0 xl:flex-1 xl:overflow-auto">
                <table className="w-full min-w-[700px] text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-[#0d1524] text-xs uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Transaction</th>
                      <th className="px-4 py-3 font-medium">Account</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 text-right font-medium">Amount</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {listedTransactions.map((transaction) => {
                      const account = accounts.find(
                        (account) => Number(account.id) === transaction.accountId
                      );
                      const increasesNetWorth = isIncomeTransaction(transaction, account);
                      return (
                        <tr key={transaction.id} className="text-slate-300">
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-white">
                              {transaction.description || (increasesNetWorth ? "Balance increased" : "Balance decreased")}
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              {formatTransactionDate(transaction.created)}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">{accountName(transaction.accountId)}</td>
                          <td className="px-3 py-2.5">{categoryName(transaction.categoryId)}</td>
                          <td className={`px-3 py-2.5 text-right font-semibold ${increasesNetWorth ? "text-emerald-300" : "text-slate-200"}`}>
                            <span className="inline-flex items-center justify-end gap-1">
                              {increasesNetWorth ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                              {increasesNetWorth ? "+" : "−"}{formatCurrency(transaction.amount)}
                            </span>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(transaction)}
                                aria-label={`Edit ${transaction.description || "transaction"}`}
                                className="rounded-md p-2 text-slate-400 hover:bg-white/10 hover:text-yellow-300"
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(transaction)}
                                aria-label={`Delete ${transaction.description || "transaction"}`}
                                className="rounded-md p-2 text-slate-400 hover:bg-red-950/50 hover:text-red-300"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        <section className="h-fit rounded-xl border border-white/10 bg-[#0b1220] p-4 xl:h-full xl:min-h-0 xl:overflow-y-auto">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-400/10 text-yellow-300">
              {editingId ? <Pencil size={18} /> : <Plus size={19} />}
            </span>
            <div>
              <h2 className="font-semibold text-white">
                {editingId ? "Edit transaction" : "Add transaction"}
              </h2>
              <p className="text-xs text-slate-500">Amounts must be positive.</p>
            </div>
          </div>

          {accountsQuery.isError ? (
            <p role="alert" className="mb-4 text-sm text-red-300">
              Could not load accounts: {accountsQuery.error.message}
            </p>
          ) : accounts.length === 0 && !accountsQuery.isPending ? (
            <div className="mb-4 rounded-lg border border-amber-400/20 bg-amber-950/20 p-3 text-sm text-amber-100">
              Create an account before adding transactions.{" "}
              <Link href="/" className="font-semibold underline">Go to home</Link>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            <label className="block text-xs text-slate-400">
              Account
              <select
                required
                value={form.accountId}
                onChange={(event) => setForm({ ...form, accountId: event.target.value })}
                className={filterInputClass}
              >
                <option value="">Select an account</option>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.displayName}</option>
                ))}
              </select>
            </label>

            <label className="block text-xs text-slate-400">
              Type
              <select
                value={form.kind}
                onChange={(event) => setForm({ ...form, kind: event.target.value as FormState["kind"] })}
                className={filterInputClass}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </label>

            <label className="block text-xs text-slate-400">
              Amount
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
                placeholder="0.00"
                className={filterInputClass}
              />
            </label>

            <label className="block text-xs text-slate-400">
              Category <span className="text-slate-500">(optional)</span>
              <select
                value={form.categoryId}
                onChange={(event) => {
                  const categoryId = event.target.value;
                  const category = categories.find((item) => String(item.id) === categoryId);
                  setForm({
                    ...form,
                    categoryId,
                    kind: category
                      ? category.type === "INCOME"
                        ? "income"
                        : "expense"
                      : form.kind,
                  });
                }}
                className={filterInputClass}
              >
                <option value="">Uncategorized</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>

            <label className="block text-xs text-slate-400">
              Date and time
              <input
                type="datetime-local"
                required
                value={form.created}
                onChange={(event) => setForm({ ...form, created: event.target.value })}
                className={filterInputClass}
              />
            </label>

            <label className="block text-xs text-slate-400">
              Description
              <input
                type="text"
                maxLength={240}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                placeholder="e.g. Groceries"
                className={filterInputClass}
              />
            </label>

            {categoriesQuery.isError && (
              <p role="alert" className="text-xs text-amber-200">
                Categories could not be loaded. You can still save this as uncategorized.
              </p>
            )}
            <p className="text-xs leading-relaxed text-slate-500">
              The selected account controls the balance direction. For credit cards and loans,
              an expense increases the amount owed and an income reduces it.
            </p>

            <div className="flex gap-2 pt-1">
              <button
                type="submit"
                disabled={accountsQuery.isPending || accounts.length === 0}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editingId ? <Pencil size={15} /> : <Plus size={17} />}
                {editingId ? "Save changes" : "Add transaction"}
              </button>
              {editingId !== null && (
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
    </div>
  );
}

const filterInputClass =
  "mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none transition focus:border-yellow-400/70";
const compactFilterInputClass =
  "w-full min-w-0 rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white outline-none transition focus:border-yellow-400/70";

function toDateTimeInput(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function getBalanceDirection(
  kind: FormState["kind"],
  account: AccountDetails | undefined
): "credit" | "debit" {
  const isLiability = isLiabilityAccount(account?.type, account?.balance);
  if (isLiability) return kind === "expense" ? "credit" : "debit";
  return kind === "expense" ? "debit" : "credit";
}

function isLiabilityAccount(accountType: string | undefined, balance?: number) {
  return (
    accountType === "CREDIT_CARD" ||
    accountType === "LOAN" ||
    (accountType === "FRIEND" && balance != null && balance < 0)
  );
}

function isIncomeTransaction(
  transaction: TransactionRecord,
  account: AccountDetails | undefined
) {
  return isLiabilityAccount(account?.type, account?.balance)
    ? transaction.debitCredit.toLowerCase() === "debit"
    : transaction.debitCredit.toLowerCase() === "credit";
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatRangeAmount(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function formatTransactionDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}
