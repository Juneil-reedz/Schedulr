"use client";

import { endOfMonth, format } from "date-fns";
import { useState, type FormEvent } from "react";
import { CardGrid, CustomCard } from "@/components/CustomCard";
import { Pencil, Plus, Trash2 } from "@/components/icons";
import { PageHeader } from "@/components/Shell";
import { Button, Field, Input, SectionTitle, cn } from "@/components/ui";
import { confirmAsk } from "@/lib/api";
import { dateStr, parse } from "@/lib/dates";
import type { BudgetExpense, BudgetTracker } from "@/lib/types";
import { useTrackerSetting } from "@/lib/useTrackerSetting";

const EMPTY_BUDGET: BudgetTracker = { limits: {}, expenses: [] };
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const money = (amount: number) => pesos.format(amount / 100);

function toCentavos(input: string) {
  if (!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(input.trim())) return null;
  return Math.round(Number(input) * 100);
}

export default function BudgetPage() {
  const { value, saving, update } = useTrackerSetting("budgetTracker");
  const budget = value ?? EMPTY_BUDGET;
  const today = dateStr(new Date());
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [limitDraft, setLimitDraft] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [editing, setEditing] = useState<string | null>(null);
  const firstDay = month + "-01";
  const lastDay = dateStr(endOfMonth(parse(firstDay)));
  const limit = budget.limits[month];
  const expenses = budget.expenses.filter((expense) => expense.date.startsWith(month + "-"))
    .sort((a, b) => b.date.localeCompare(a.date));
  const spent = expenses.reduce((total, expense) => total + expense.amount, 0);
  const remaining = limit === undefined ? undefined : limit - spent;

  function resetExpense(nextMonth = month) {
    setEditing(null);
    setDescription("");
    setAmount("");
    setDate(today.startsWith(nextMonth + "-") ? today : nextMonth + "-01");
  }

  async function saveLimit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = toCentavos(limitDraft ?? "");
    if (amount === null) return;
    if (await update((current = EMPTY_BUDGET) => ({ ...current, limits: { ...current.limits, [month]: amount } }))) {
      setLimitDraft(null);
    }
  }

  async function saveExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cents = toCentavos(amount);
    const text = description.trim();
    if (!text || cents === null || cents <= 0 || date < firstDay || date > lastDay) return;
    const expense = { id: editing ?? crypto.randomUUID(), description: text, amount: cents, date };
    if (await update((current = EMPTY_BUDGET) => ({
      ...current,
      expenses: editing ? current.expenses.map((item) => item.id === editing ? expense : item) : [...current.expenses, expense],
    }))) resetExpense();
  }

  function editExpense(expense: BudgetExpense) {
    setEditing(expense.id);
    setDescription(expense.description);
    setAmount(String(expense.amount / 100));
    setDate(expense.date);
    document.getElementById("expense-description")?.focus();
  }

  async function removeExpense(expense: BudgetExpense) {
    if (!(await confirmAsk(`Delete “${expense.description}” from this budget?`))) return;
    if (await update((current = EMPTY_BUDGET) => ({ ...current, expenses: current.expenses.filter((item) => item.id !== expense.id) })) && editing === expense.id) {
      resetExpense();
    }
  }

  return (
    <>
      <PageHeader title="Budget" help={<p>Set a spending limit for each month and log expenses in Philippine pesos.</p>}>
        <Input type="month" aria-label="Budget month" className="w-auto" value={month} disabled={saving} onChange={(event) => {
          const next = event.target.value;
          if (!next) return;
          setMonth(next);
          setLimitDraft(null);
          resetExpense(next);
        }} />
      </PageHeader>
      <CardGrid className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <CustomCard view="budget" id="summary" label="Monthly budget">
          <section className="clay shape-a p-6">
            <SectionTitle>{format(parse(firstDay), "MMMM yyyy")}</SectionTitle>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div><dt className="text-sm text-muted">Budget</dt><dd className="num break-words text-lg font-semibold">{limit === undefined ? "—" : money(limit)}</dd></div>
              <div><dt className="text-sm text-muted">Spent</dt><dd className="num break-words text-lg font-semibold" data-testid="budget-spent">{money(spent)}</dd></div>
              <div><dt className="text-sm text-muted">{remaining !== undefined && remaining < 0 ? "Over budget" : "Remaining"}</dt><dd className={cn("num break-words text-lg font-semibold", remaining !== undefined && remaining < 0 && "text-danger")} data-testid="budget-remaining">{remaining === undefined ? "—" : money(Math.abs(remaining))}</dd></div>
            </dl>
            {limit !== undefined && limit > 0 && <progress className="mt-4 h-2 w-full accent-forest" aria-label="Monthly budget used" value={Math.min(spent, limit)} max={limit} />}
            <form onSubmit={saveLimit} className="mt-4 flex flex-wrap items-end gap-2">
              <Field label="Monthly limit (₱)" htmlFor="budget-limit" className="min-w-32 flex-1">
                <Input id="budget-limit" type="number" step="0.01" min="0" max="999999999.99" value={limitDraft ?? (limit === undefined ? "" : String(limit / 100))} onChange={(event) => setLimitDraft(event.target.value)} disabled={saving} />
              </Field>
              <Button type="submit" tone="forest" disabled={saving || toCentavos(limitDraft ?? "") === null}>Save limit</Button>
            </form>
          </section>
        </CustomCard>
        <CustomCard view="budget" id="expenses" label="Expenses">
          <section className="clay shape-b p-6">
            <SectionTitle>Expenses</SectionTitle>
            <form onSubmit={saveExpense} className="mt-4 grid grid-cols-2 gap-3">
              <Field label="Description" htmlFor="expense-description" className="col-span-2">
                <Input id="expense-description" placeholder="Groceries" required maxLength={120} value={description} disabled={saving} onChange={(event) => setDescription(event.target.value)} />
              </Field>
              <Field label="Amount (₱)" htmlFor="expense-amount">
                <Input id="expense-amount" type="number" required min="0.01" max="999999999.99" step="0.01" value={amount} disabled={saving} onChange={(event) => setAmount(event.target.value)} />
              </Field>
              <Field label="Date" htmlFor="expense-date">
                <Input id="expense-date" type="date" required min={firstDay} max={lastDay} value={date} disabled={saving} onChange={(event) => setDate(event.target.value)} />
              </Field>
              <div className="col-span-2 flex flex-wrap gap-2">
                <Button type="submit" tone="forest" disabled={saving || !description.trim() || (toCentavos(amount) ?? 0) <= 0}>{editing ? "Save expense" : <><Plus size={17} /> Add expense</>}</Button>
                {editing && <Button tone="ghost" onClick={() => resetExpense()} disabled={saving}>Cancel</Button>}
              </div>
            </form>
            {expenses.length === 0 ? <p className="mt-5 text-sm text-muted">No expenses this month.</p> : (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {expenses.map((expense) => (
                  <li key={expense.id} className="flex flex-wrap items-center gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold">{expense.description}</p>
                      <p className="text-sm text-muted">{format(parse(expense.date), "d MMM")}</p>
                    </div>
                    <span className="num font-semibold">{money(expense.amount)}</span>
                    <Button tone="ghost" size="iconSm" disabled={saving} aria-label={`Edit ${expense.description}`} onClick={() => editExpense(expense)}><Pencil size={16} /></Button>
                    <Button tone="danger" size="iconSm" disabled={saving} aria-label={`Delete ${expense.description}`} onClick={() => void removeExpense(expense)}><Trash2 size={16} /></Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </CustomCard>
      </CardGrid>
    </>
  );
}
