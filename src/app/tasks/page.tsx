"use client";
import { isBefore, startOfDay } from "date-fns";
import { Check, Ellipsis, Link2, Plus, Repeat, Trash2, TriangleAlert } from "@/components/icons";
import { useRef, useState, type FormEvent } from "react";
import { ChecklistPanel } from "@/components/ChecklistPanel";
import { CardGrid, CustomCard } from "@/components/CustomCard";
import { PageHeader } from "@/components/Shell";
import { blankTask, PRIORITIES } from "@/components/TaskDialog";
import { Button, Field, Input, Modal, SectionTitle, Select, Textarea, cn } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtTime, isDateOnly, parse, relDay } from "@/lib/dates";
import { useApp, useCategory, useVisible } from "@/lib/store";
import { capitalizeFirst } from "@/lib/text";
import type { Task, TaskListDetails } from "@/lib/types";

const PRIORITY_COLOR = ["var(--sage-soft)", "var(--cream-deep)", "var(--marigold-soft)", "var(--terracotta-soft)"];
const DEFAULT_LIST = "To do";
const EMPTY_DETAILS: TaskListDetails = { due: "", categoryId: "", priority: 1, notes: "" };
type QuickTaskFields = Pick<Task, "title" | "listName">;

function TaskRow({ t }: { t: Task }) {
  const h24 = useApp((s) => s.settings.clock24h ?? false);
  const openTask = useApp((s) => s.openTask);
  const refreshTasks = useApp((s) => s.refreshTasks);
  const bump = useApp((s) => s.bump);
  const toast = useApp((s) => s.toast);
  const fail = useApp((s) => s.fail);
  const cat = useCategory()(t.categoryId);
  const due = t.due ? parse(t.due) : null;
  const overdue = !t.done && due && (isDateOnly(t.due!) ? isBefore(due, startOfDay(new Date())) : due < new Date());
  const hasDetails = Boolean(t.notes.trim() || t.due || t.categoryId || t.eventId || t.recur.freq !== "none" || t.priority !== 1 || t.remindOffset !== null);
  async function toggle() {
    try {
      const after = await api.setTaskDone(t.id, !t.done);
      await refreshTasks();
      bump();
      toast(!t.done ? (after.done ? "Done" : "Done. The next one is scheduled") : "Marked as not done");
    } catch (e) {
      fail(e);
    }
  }
  return (
    <li className="flex items-center gap-3.5 py-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={t.done}
        aria-label={`${t.done ? "Mark not done" : "Complete"}: ${t.title}`}
        onClick={toggle}
        className={cn("press grid h-8 w-8 shrink-0 place-items-center rounded-full", t.done ? "bg-forest text-on-dark shadow-raise" : "bg-cream-deep shadow-sunk")}
      >
        {t.done && <Check size={17} strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-md text-ink", t.done && "text-muted line-through decoration-terracotta/50")}>{t.title}</p>
        {(due || cat || t.recur.freq !== "none" || t.eventId) && <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
          {due && (
            <span className={cn(overdue && "font-semibold text-terracotta")}>
              {overdue && <TriangleAlert size={13} className="mr-1 inline -translate-y-px" aria-hidden />}
              {relDay(due)}
              {!isDateOnly(t.due!) && ` at ${fmtTime(due, h24)}`}
            </span>
          )}
          {cat && (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: cat.color }} />
              {cat.name}
            </span>
          )}
          {t.recur.freq !== "none" && (
            <span className="inline-flex items-center gap-1">
              <Repeat size={12} aria-hidden /> Repeats {t.recur.freq}
            </span>
          )}
          {t.eventId && (
            <span className="inline-flex items-center gap-1">
              <Link2 size={12} aria-hidden /> Linked to an event
            </span>
          )}
        </p>}
      </div>
      {t.priority !== 1 && <span className="hidden rounded-full px-2.5 py-0.5 text-xs font-semibold text-ink sm:inline" style={{ background: PRIORITY_COLOR[t.priority] }}>
        {PRIORITIES[t.priority]}
      </span>}
      {hasDetails && <Button tone="ghost" size="iconSm" className="shrink-0" onClick={() => openTask(t)} aria-label={`Edit details for ${t.title}`} title="Edit item details">
        <Ellipsis size={18} aria-hidden />
      </Button>}
    </li>
  );
}

function ListQuickAdd({ name, save }: {
  name: string;
  save: (fields: QuickTaskFields, onSaved: () => void) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = capitalizeFirst(title.trim());
    if (!text || saving) return;
    setSaving(true);
    try {
      await save({ title: text, listName: name }, () => setTitle(""));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
      <Input
        aria-label={`New to-do item in ${name}`}
        placeholder="Add a to-do item"
        className="min-w-0 flex-1"
        value={title}
        readOnly={saving}
        onChange={(event) => setTitle(capitalizeFirst(event.target.value))}
        autoCapitalize="sentences"
      />
      <Button type="submit" tone="forest" size="sm" disabled={saving || !title.trim()} aria-label={`Add item to ${name}`}>Add item</Button>
    </form>
  );
}

export default function TasksPage() {
  const tasks = useApp((s) => s.tasks);
  const categories = useApp((s) => s.categories);
  const savedListNames = useApp((s) => s.settings.taskListNames);
  const savedDetails = useApp((s) => s.settings.taskListDetails);
  const setSetting = useApp((s) => s.setSetting);
  const refreshTasks = useApp((s) => s.refreshTasks);
  const bump = useApp((s) => s.bump);
  const fail = useApp((s) => s.fail);
  const visible = useVisible();
  const [editor, setEditor] = useState<{ name: string; details: TaskListDetails; existing: boolean } | null>(null);
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deletingRef = useRef(false);

  const tasksByList = new Map<string, Task[]>();
  for (const name of savedListNames ?? []) tasksByList.set(name, []);
  for (const name of Object.keys(savedDetails ?? {})) {
    if (!tasksByList.has(name)) tasksByList.set(name, []);
  }
  const visibleTasks = tasks.filter((task) => visible(task.categoryId));
  for (const task of visibleTasks) {
    const name = task.listName?.trim() || DEFAULT_LIST;
    const list = tasksByList.get(name);
    if (list) list.push(task);
    else tasksByList.set(name, [task]);
  }
  const listNames = [...tasksByList.keys()].sort((a, b) => a.localeCompare(b));

  async function saveQuickTask(fields: QuickTaskFields, onSaved: () => void) {
    try {
      await api.saveTask({ ...blankTask(), ...fields });
      onSaved();
      await refreshTasks();
      bump();
    } catch (x) {
      fail(x);
    }
  }

  const nameTaken = (name: string) => listNames.some((existing) => existing.toLowerCase() === name.toLowerCase());
  const getDetails = (name: string) =>
    savedDetails && Object.prototype.hasOwnProperty.call(savedDetails, name) ? savedDetails[name] : EMPTY_DETAILS;

  async function saveList(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editor || creatingRef.current) return;
    const name = editor.name.trim();
    if (!name || (!editor.existing && nameTaken(name))) return;
    creatingRef.current = true;
    setCreating(true);
    try {
      const saved = useApp.getState().settings.taskListDetails;
      await setSetting("taskListDetails", { ...saved, [name]: { ...editor.details, notes: editor.details.notes.trim() } });
      setEditor(null);
    } catch (error) {
      fail(error);
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function deleteList() {
    if (deleteTarget === null || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    try {
      const { taskListNames, taskListDetails } = await api.deleteTaskList(deleteTarget);
      useApp.setState((state) => ({ settings: { ...state.settings, taskListNames, taskListDetails } }));
      setDeleteTarget(null);
      await refreshTasks();
      bump();
    } catch (error) {
      fail(error);
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  const renderList = (name: string) => {
    const tasks = tasksByList.get(name)!;
    tasks.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    const completed = tasks.filter((task) => task.done).length;
    const details = getDetails(name);
    const category = categories.find((item) => item.id === details.categoryId);

    return (
      <CustomCard key={name} view="tasks" id={`list-${name}`} label={name}>
      <section className="clay shape-a px-6 py-5">
        <div className="flex items-start justify-between gap-2 pr-16">
          <SectionTitle className="min-w-0 break-words">{name}</SectionTitle>
          <div className="flex shrink-0 gap-1">
            <Button tone="ghost" size="iconSm" aria-label={`Edit task card ${name}`} onClick={() => setEditor({ name, details, existing: true })}>
              <Ellipsis size={18} aria-hidden />
            </Button>
            <Button tone="danger" size="iconSm" aria-label={`Delete task card ${name}`} title="Delete task card" onClick={() => setDeleteTarget(name)}>
              <Trash2 size={17} aria-hidden />
            </Button>
          </div>
        </div>
        {(details.due || category || details.priority !== 1) && (
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
            {details.due && <span>Due {relDay(parse(details.due))}</span>}
            {category && <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-2 w-2 rounded-full" style={{ background: category.color }} />{category.name}</span>}
            {details.priority !== 1 && <span>{PRIORITIES[details.priority]} priority</span>}
          </div>
        )}
        {details.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{details.notes}</p>}
        <ChecklistPanel title={name} completed={completed} total={tasks.length}>
          {tasks.length > 0 && (
            <ul className="mt-1 divide-y divide-line">
              {tasks.map((task) => <TaskRow key={task.id} t={task} />)}
            </ul>
          )}
          <ListQuickAdd name={name} save={saveQuickTask} />
        </ChecklistPanel>
      </section>
      </CustomCard>
    );
  };

  return (
    <>
      <PageHeader title="Tasks" help={<p>Create a task with a title and optional details, then add to-do items in its checklist.</p>}>
        <Button tone="primary" onClick={() => setEditor({ name: "", details: EMPTY_DETAILS, existing: false })}><Plus size={18} /> New task</Button>
      </PageHeader>
      {listNames.length > 0 ? (
        <CardGrid className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
          {listNames.map(renderList)}
        </CardGrid>
      ) : (
        <CardGrid className="flex flex-col"><CustomCard view="tasks" id="empty" label="Task notices"><section className="clay shape-a px-6 py-5">
          <SectionTitle>No task cards yet</SectionTitle>
          <p className="mt-1 text-muted">Select New task to create a card, then add items to its checklist.</p>
        </section></CustomCard></CardGrid>
      )}
      {editor && (
        <Modal open onOpenChange={(open) => { if (!open && !creatingRef.current) setEditor(null); }} title={editor.existing ? "Edit task card" : "New task"}>
          <form onSubmit={saveList} className="grid gap-4">
            <fieldset className="grid gap-4 sm:grid-cols-2" disabled={creating}>
              <Field label="Due date" htmlFor="task-card-due">
                <Input id="task-card-due" type="date" value={editor.details.due} onChange={(e) => setEditor({ ...editor, details: { ...editor.details, due: e.target.value } })} />
              </Field>
              <Field label="Priority" htmlFor="task-card-priority">
                <Select id="task-card-priority" value={editor.details.priority} onChange={(e) => setEditor({ ...editor, details: { ...editor.details, priority: Number(e.target.value) } })}>
                  {PRIORITIES.map((priority, index) => <option key={priority} value={index}>{priority}</option>)}
                </Select>
              </Field>
              <Field label="Category" htmlFor="task-card-category" className="sm:col-span-2">
                <Select id="task-card-category" value={editor.details.categoryId} onChange={(e) => setEditor({ ...editor, details: { ...editor.details, categoryId: e.target.value } })}>
                  <option value="">No category</option>
                  {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </Select>
              </Field>
              <Field label="Notes" htmlFor="task-card-notes" className="sm:col-span-2">
                <Textarea id="task-card-notes" value={editor.details.notes} onChange={(e) => setEditor({ ...editor, details: { ...editor.details, notes: e.target.value } })} />
              </Field>
            </fieldset>
            <Field label="Task title" htmlFor="task-card-title">
              <Input id="task-card-title" value={editor.name} onChange={(e) => setEditor({ ...editor, name: e.target.value })} placeholder="Grocery" required readOnly={editor.existing || creating} />
            </Field>
            {!editor.existing && nameTaken(editor.name.trim()) && <p role="status" className="text-sm text-muted">A task with that title already exists.</p>}
            <Button type="submit" tone="forest" className="justify-self-end" disabled={creating || !editor.name.trim() || (!editor.existing && nameTaken(editor.name.trim()))}>
              {editor.existing ? "Save details" : "Create task"}
            </Button>
          </form>
        </Modal>
      )}
      {deleteTarget !== null && (
        <Modal open onOpenChange={(open) => { if (!open && !deletingRef.current) setDeleteTarget(null); }} title="Delete task card"
          footer={<>
            <Button tone="ghost" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button tone="danger" disabled={deleting} onClick={() => void deleteList()}>{deleting ? "Deleting…" : "Delete task card"}</Button>
          </>}
        >
          <p className="text-ink">Delete “{deleteTarget}” and all its checklist items?</p>
        </Modal>
      )}
    </>
  );
}
