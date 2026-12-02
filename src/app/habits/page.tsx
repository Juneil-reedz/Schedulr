"use client";

import { addDays, format, startOfWeek } from "date-fns";
import { useState, type FormEvent } from "react";
import { CardGrid, CustomCard } from "@/components/CustomCard";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "@/components/icons";
import { PageHeader } from "@/components/Shell";
import { Button, Field, Input, SectionTitle, cn } from "@/components/ui";
import { confirmAsk } from "@/lib/api";
import { dateStr } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import type { Habit } from "@/lib/types";
import { useTrackerSetting } from "@/lib/useTrackerSetting";

function currentStreak(completed: Set<string>, today: Date) {
  let day = completed.has(dateStr(today)) ? today : addDays(today, -1);
  let count = 0;
  while (completed.has(dateStr(day))) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

export default function HabitsPage() {
  const { value, saving, update } = useTrackerSetting("habits");
  const habits = value ?? [];
  const today = useNow(60_000);
  const todayKey = dateStr(today);
  const [week, setWeek] = useState(0);
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const dates = Array.from({ length: 7 }, (_, index) => addDays(monday, index - week * 7));
  const todayCount = habits.filter((habit) => habit.completed.includes(todayKey)).length;

  async function addHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = name.trim();
    if (!text) return;
    if (await update((current = []) => [...current, { id: crypto.randomUUID(), name: text, completed: [] }])) setName("");
  }

  async function renameHabit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = editing?.name.trim();
    if (!editing || !text) return;
    if (await update((current = []) => current.map((habit) => habit.id === editing.id ? { ...habit, name: text } : habit))) {
      setEditing(null);
    }
  }

  function toggleDay(id: string, date: string) {
    void update((current = []) => current.map((habit) => {
      if (habit.id !== id) return habit;
      const completed = habit.completed.includes(date)
        ? habit.completed.filter((day) => day !== date)
        : [...habit.completed, date];
      return { ...habit, completed };
    }));
  }

  async function removeHabit(habit: Habit) {
    if (!(await confirmAsk(`Delete “${habit.name}” and its completion history?`))) return;
    if (await update((current = []) => current.filter((item) => item.id !== habit.id)) && editing?.id === habit.id) setEditing(null);
  }

  return (
    <>
      <PageHeader title="Habits" help={<p>Add a daily habit and mark the days you complete it. Use the arrows to review or fill in earlier weeks.</p>} />
      <CardGrid className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <CustomCard view="habits" id="overview" label="Habit overview" defaultSpan={2}>
          <section className="clay shape-a p-6">
            <SectionTitle>Today</SectionTitle>
            <p className="mt-1 text-sm text-muted" aria-live="polite">{todayCount} of {habits.length} habits complete</p>
            <form onSubmit={addHabit} className="mt-4 flex flex-wrap items-end gap-2">
              <Field label="Habit name" htmlFor="habit-name" className="min-w-36 flex-1">
                <Input id="habit-name" placeholder="Read for 20 minutes" required maxLength={90} value={name} disabled={saving} onChange={(event) => setName(event.target.value)} />
              </Field>
              <Button type="submit" tone="forest" disabled={saving || !name.trim()}><Plus size={17} /> Add habit</Button>
            </form>
            {habits.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <Button type="button" tone="clay" size="iconSm" aria-label="Previous seven days" onClick={() => setWeek((offset) => offset + 1)}><ChevronLeft size={18} /></Button>
                <Button type="button" tone="clay" size="iconSm" aria-label="Next seven days" disabled={week === 0} onClick={() => setWeek((offset) => Math.max(0, offset - 1))}><ChevronRight size={18} /></Button>
                <p className="num text-sm font-semibold" aria-live="polite">{format(dates[0], "d MMM yyyy")} – {format(dates[6], "d MMM yyyy")}</p>
                {week > 0 && <Button type="button" tone="ghost" size="sm" onClick={() => setWeek(0)}>Back to today</Button>}
              </div>
            )}
          </section>
        </CustomCard>
        {habits.map((habit) => {
          const completed = new Set(habit.completed);
          const streak = currentStreak(completed, today);
          return (
            <CustomCard key={habit.id} view="habits" id={habit.id} label={habit.name}>
              <section className="clay shape-b p-6">
                {editing?.id === habit.id ? (
                  <form onSubmit={renameHabit} className="flex flex-wrap items-end gap-2">
                    <Field label="New habit name" htmlFor="rename-habit" className="min-w-36 flex-1">
                      <Input id="rename-habit" autoFocus required maxLength={90} value={editing.name} disabled={saving}
                        onChange={(event) => setEditing({ id: habit.id, name: event.target.value })} />
                    </Field>
                    <Button type="submit" tone="forest" size="sm" disabled={saving || !editing.name.trim()}>Save name</Button>
                    <Button type="button" tone="ghost" size="sm" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button>
                  </form>
                ) : <div className="flex items-start gap-1">
                  <SectionTitle className="min-w-0 flex-1 break-words">{habit.name}</SectionTitle>
                  <Button tone="ghost" size="iconSm" disabled={saving} aria-label={`Rename ${habit.name}`} onClick={() => setEditing({ id: habit.id, name: habit.name })}><Pencil size={16} /></Button>
                  <Button tone="danger" size="iconSm" disabled={saving} aria-label={`Delete ${habit.name}`} onClick={() => void removeHabit(habit)}><Trash2 size={16} /></Button>
                </div>}
                <p className="mt-1 text-sm text-muted">{streak} {streak === 1 ? "day" : "days"} in a row</p>
                <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label={`Daily progress for ${habit.name}`}>
                  {dates.map((date) => {
                    const key = dateStr(date);
                    const checked = completed.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={checked}
                        aria-label={`${habit.name}, ${format(date, "EEEE d MMMM yyyy")}`}
                        title={format(date, "EEEE d MMMM")}
                        disabled={saving || key > todayKey}
                        onClick={() => toggleDay(habit.id, key)}
                        className={cn(
                          "press flex min-w-0 flex-col items-center gap-1 rounded-xl px-0.5 py-2 text-2xs font-semibold disabled:opacity-50",
                          checked ? "bg-forest text-on-dark" : "bg-cream-deep text-ink",
                          key === todayKey && "ring-2 ring-terracotta",
                        )}
                      >
                        <span>{format(date, "EEE")}</span>
                        <span className="num text-sm">{format(date, "d")}</span>
                        {checked ? <Check size={13} aria-hidden /> : <span aria-hidden className="h-[13px]" />}
                      </button>
                    );
                  })}
                </div>
              </section>
            </CustomCard>
          );
        })}
      </CardGrid>
    </>
  );
}
