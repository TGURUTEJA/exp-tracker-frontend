"use client";

import { createTransaction, getAccountdata, getCategories } from "@/app/actions";
import type { AccountDetails } from "@/types/AccountTyes";
import type { TransactionPayload } from "@/types/TransactionTypes";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";

interface CreateTransactionModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
}

type FormState = {
  accountId: string;
  categoryId: string;
  amount: string;
  kind: "expense" | "income";
  created: string;
  description: string;
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none transition focus:border-yellow-400/70";

function emptyForm(): FormState {
  return {
    accountId: "",
    categoryId: "",
    amount: "",
    kind: "expense",
    created: toDateTimeInput(new Date()),
    description: "",
  };
}

export default function CreateTransactionModal({ open, setOpen }: CreateTransactionModalProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const accountsQuery = useQuery({
    queryKey: ["AccountSummary"],
    queryFn: getAccountdata,
    enabled: open,
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
    enabled: open,
  });

  const accounts = accountsQuery.data?.data?.accountDetailsList ?? [];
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
    const account = accounts.find((item) => Number(item.id) === Number(form.accountId));
    const payload: TransactionPayload = {
      accountId: Number(form.accountId),
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      amount: Number(form.amount),
      debitCredit: getBalanceDirection(form.kind, account),
      created: form.created,
      description: form.description.trim(),
    };

    setIsSaving(true);
    try {
      const response = await createTransaction(payload);
      if (response.error) throw new Error(response.message || "Transaction could not be saved");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["transactions"] }),
        queryClient.invalidateQueries({ queryKey: ["TransactionHistory"] }),
        queryClient.invalidateQueries({ queryKey: ["AccountSummary"] }),
      ]);
      setOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Transaction could not be saved.");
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
        aria-labelledby="create-transaction-title"
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-800 p-5 shadow-2xl sm:p-6"
      >
        <button
          type="button"
          aria-label="Close add transaction dialog"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 rounded-md p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
        <h2 id="create-transaction-title" className="mb-1 pr-8 text-xl font-bold text-white">
          Add transaction
        </h2>
        <p className="mb-5 text-sm text-slate-400">Amounts must be positive.</p>

        {errorMessage && <p role="alert" className="mb-3 rounded-lg bg-red-950/50 p-3 text-sm text-red-200">{errorMessage}</p>}
        {accountsQuery.isError && <p role="alert" className="mb-3 text-sm text-red-300">Could not load accounts: {accountsQuery.error.message}</p>}
        {accounts.length === 0 && !accountsQuery.isPending && !accountsQuery.isError && (
          <p className="mb-3 rounded-lg border border-amber-400/20 bg-amber-950/20 p-3 text-sm text-amber-100">Create an account before adding transactions.</p>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block text-xs text-slate-400">
            Account
            <select required value={form.accountId} onChange={(event) => setForm({ ...form, accountId: event.target.value })} className={inputClass}>
              <option value="">Select an account</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.displayName}</option>)}
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Type
            <select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as FormState["kind"] })} className={inputClass}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Amount
            <input type="number" min="0.01" step="0.01" required value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} placeholder="0.00" className={inputClass} />
          </label>
          <label className="block text-xs text-slate-400">
            Category <span className="text-slate-500">(optional)</span>
            <select
              value={form.categoryId}
              onChange={(event) => {
                const categoryId = event.target.value;
                const category = categories.find((item) => String(item.id) === categoryId);
                setForm({ ...form, categoryId, kind: category ? category.type === "INCOME" ? "income" : "expense" : form.kind });
              }}
              className={inputClass}
            >
              <option value="">Uncategorized</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Date and time
            <input type="datetime-local" required value={form.created} onChange={(event) => setForm({ ...form, created: event.target.value })} className={inputClass} />
          </label>
          <label className="block text-xs text-slate-400">
            Description
            <input type="text" maxLength={240} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="e.g. Groceries" className={inputClass} />
          </label>
          {categoriesQuery.isError && <p role="alert" className="text-xs text-amber-200">Categories could not be loaded. You can still save this as uncategorized.</p>}
          <p className="text-xs leading-relaxed text-slate-500">For credit cards and loans, an expense increases the amount owed and income reduces it.</p>
          <button type="submit" disabled={accountsQuery.isPending || accounts.length === 0 || isSaving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-yellow-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-50">
            <Plus size={17} />{isSaving ? "Adding transaction…" : "Add transaction"}
          </button>
        </form>
      </section>
    </div>
  );
}

function toDateTimeInput(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 16);
}

function getBalanceDirection(kind: FormState["kind"], account: AccountDetails | undefined): "credit" | "debit" {
  const isLiability =
    account?.type === "CREDIT_CARD" ||
    account?.type === "LOAN" ||
    (account?.type === "FRIEND" && account.balance != null && account.balance < 0);
  if (isLiability) return kind === "expense" ? "credit" : "debit";
  return kind === "expense" ? "debit" : "credit";
}
