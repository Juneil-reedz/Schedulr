"use client";
import { addDays, addMonths, addWeeks, format, isSameDay, isSameMonth, startOfWeek } from "date-fns";
import { ChevronLeft, ChevronRight, ImagePlus, Plus, Repeat, TriangleAlert } from "@/components/icons";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent } from "react";
import { PageHeader } from "@/components/Shell";
import { Button, Input, Modal, Segmented, cn } from "@/components/ui";
import { CARD_COLORS, CardGrid, CustomCard } from "@/components/CustomCard";
import { onDay, useOccurrences } from "@/components/widgets/calendar";
import { api, fileSrc, pickImage } from "@/lib/api";
import { useFileSrc } from "@/lib/hooks";
import { WEEKDAYS, dateColorStyle, dateStr, dtStr, fmtTime, monthGrid, parse, relDay } from "@/lib/dates";
import { useApp, useCategory } from "@/lib/store";
import type { CalendarDateDecoration, Occurrence } from "@/lib/types";

type View = "month" | "week" | "day" | "agenda";
const HOUR = 52;
const EMOJI_TYPE = "text/schedulr-date-emoji";
const DATE_EMOJI = [
  { emoji: "🎂", label: "Birthday cake" },
  { emoji: "🎉", label: "Celebration" },
  { emoji: "🎁", label: "Gift" },
  { emoji: "🌸", label: "Flower" },
  { emoji: "❤️", label: "Heart" },
  { emoji: "⭐", label: "Star" },
  { emoji: "✈️", label: "Travel" },
  { emoji: "☕", label: "Coffee" },
];

type DateAppearance = (key: string) => { style?: CSSProperties; emoji?: string | null };
type DateControls = {
  onDateColor: (date: Date) => void;
  appearance: DateAppearance;
  dropEmoji: (event: DragEvent, key: string) => boolean;
};

function DateEmoji({ emoji }: { emoji?: string | null }) {
  if (!emoji) return null;
  return <span role="img" aria-label={DATE_EMOJI.find((item) => item.emoji === emoji)?.label ?? "Date emoji"} className="text-base leading-none">{emoji}</span>;
}

function DateColorButton({ date, className, onSelect }: {
  date: Date;
  className: string;
  onSelect: (date: Date) => void;
}) {
  return (
    <button type="button" className={className}
      aria-label={`Decorate ${format(date, "EEEE d MMMM yyyy")}`} title="Decorate date"
      onClick={(e) => { e.stopPropagation(); onSelect(date); }} onDoubleClick={(e) => e.stopPropagation()}>
      {format(date, "d")}
    </button>
  );
}

/** Moving one occurrence moves its whole series by the same amount. */
function useMove() {
  const bump = useApp((s) => s.bump);
  const toast = useApp((s) => s.toast);
  const fail = useApp((s) => s.fail);
  return async (o: Occurrence, target: Date) => {
    const delta = target.getTime() - parse(o.start).getTime();
    if (delta === 0) return;
    const ev = o.event;
    const newStart = new Date(parse(ev.start).getTime() + delta);
    try {
      await api.moveEvent(ev.id, ev.allDay ? dateStr(newStart) : dtStr(newStart));
      bump();
      toast(ev.recur.freq !== "none" ? "Moved every repeat of this event" : "Event moved");
    } catch (e) {
      fail(e);
    }
  };
}

function Chip({ o, compact }: { o: Occurrence; compact?: boolean }) {
  const cat = useCategory()(o.event.categoryId);
  const h24 = useApp((s) => s.settings.clock24h ?? false);
  const openEvent = useApp((s) => s.openEvent);
  const color = cat?.color ?? "var(--terracotta)";
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/schedulr", o.key);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={(e) => {
        e.stopPropagation();
        openEvent(o.event);
      }}
      title={`${o.event.title}${o.conflict ? " (overlaps another event)" : ""}`}
      className={cn(
        "press flex w-full min-w-0 cursor-grab items-center gap-1.5 rounded-[10px] px-2 py-1 text-left text-xs active:cursor-grabbing",
        o.event.allDay ? "text-on-dark" : "bg-cream text-ink shadow-raise",
      )}
      style={o.event.allDay ? { background: color } : undefined}
    >
      {!o.event.allDay && <span aria-hidden className="h-3.5 w-1 shrink-0 rounded-full" style={{ background: color }} />}
      {!o.event.allDay && !compact && <span className="num shrink-0 text-muted">{fmtTime(parse(o.start), h24)}</span>}
      <span className="min-w-0 flex-1 truncate font-medium">{o.event.title}</span>
      {o.event.recur.freq !== "none" && <Repeat size={12} className="shrink-0 opacity-70" aria-label="Repeats" />}
      {o.conflict && <TriangleAlert size={13} className="shrink-0 text-terracotta" aria-label="Overlaps another event" />}
    </button>
  );
}

function MonthView({ cursor, occ, move, onDateColor, appearance, dropEmoji, style }: DateControls & { cursor: Date; occ: Occurrence[]; move: ReturnType<typeof useMove>; style?: CSSProperties; className?: string }) {
  const grid = monthGrid(cursor);
  const openEvent = useApp((s) => s.openEvent);
  const [over, setOver] = useState<string | null>(null);
  const today = new Date();
  return (
    <div className="clay shape-a overflow-hidden p-3 sm:p-4" style={style}>
      <div className="grid grid-cols-7">
        {WEEKDAYS.map((d) => (
          <div key={d} className="pb-2 text-center text-sm font-semibold text-muted">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {grid.map((d) => {
          const items = occ.filter((o) => onDay(o, d));
          const k = dateStr(d);
          const decoration = appearance(k);
          return (
            <div
              key={k}
              role="group"
              style={decoration.style}
              tabIndex={0}
              aria-label={`${format(d, "EEEE d MMMM")}, ${items.length} events. Press Enter to add one.`}
              onKeyDown={(e) => e.key === "Enter" && e.target === e.currentTarget && openEvent({ start: `${k}T09:00`, end: `${k}T10:00` })}
              onDoubleClick={() => openEvent({ start: `${k}T09:00`, end: `${k}T10:00` })}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(k);
              }}
              onDragLeave={() => setOver((x) => (x === k ? null : x))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                if (dropEmoji(e, k)) return;
                const o = occ.find((x) => x.key === e.dataTransfer.getData("text/schedulr"));
                if (!o) return;
                const s = parse(o.start);
                move(o, new Date(d.getFullYear(), d.getMonth(), d.getDate(), s.getHours(), s.getMinutes()));
              }}
              className={cn(
                "flex min-h-[112px] min-w-0 flex-col gap-1 rounded-[16px] p-1.5 transition-[background-color] duration-150",
                isSameMonth(d, cursor) ? "bg-[color-mix(in_oklab,var(--cream-deep)_55%,transparent)]" : !decoration.style && "opacity-55",
                over === k && "ring-2 ring-inset ring-forest",
              )}
            >
              <div className="flex items-center justify-between gap-1">
              <DateEmoji emoji={decoration.emoji} />
              <DateColorButton date={d} onSelect={onDateColor}
                className={cn(
                  "num ml-auto grid h-7 w-7 place-items-center rounded-full text-sm",
                  isSameDay(d, today) && (decoration.style ? "font-bold ring-1 ring-current" : "bg-marigold font-bold text-on-marigold shadow-raise"),
                )}
              />
              </div>
              {items.slice(0, 3).map((o) => (
                <Chip key={o.key} o={o} compact />
              ))}
              {items.length > 3 && <span className={cn("px-1 text-2xs", !decoration.style && "text-muted")}>{items.length - 3} more</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Lays out overlapping timed events side by side. */
function columns(items: Occurrence[]) {
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start));
  const out: { o: Occurrence; col: number; cols: number }[] = [];
  let group: typeof out = [];
  let groupEnd = 0;
  const flush = () => {
    const n = Math.max(1, ...group.map((g) => g.col + 1));
    group.forEach((g) => (g.cols = n));
    out.push(...group);
    group = [];
  };
  for (const o of sorted) {
    const s = parse(o.start).getTime(), e = parse(o.end).getTime();
    if (group.length && s >= groupEnd) flush();
    const used = new Set(group.filter((g) => parse(g.o.end).getTime() > s).map((g) => g.col));
    let col = 0;
    while (used.has(col)) col++;
    group.push({ o, col, cols: 1 });
    groupEnd = Math.max(groupEnd, e);
  }
  flush();
  return out;
}

function TimeGrid({ days, occ, move, onDateColor, appearance, dropEmoji, style }: DateControls & { days: Date[]; occ: Occurrence[]; move: ReturnType<typeof useMove>; style?: CSSProperties; className?: string }) {
  const h24 = useApp((s) => s.settings.clock24h ?? false);
  const openEvent = useApp((s) => s.openEvent);
  const cat = useCategory();
  const scroller = useRef<HTMLDivElement>(null);
  const now = new Date();
  useEffect(() => {
    scroller.current?.scrollTo({ top: HOUR * 7 });
  }, []);
  const minutesAt = (e: React.DragEvent | React.MouseEvent, el: HTMLElement) => {
    const y = e.clientY - el.getBoundingClientRect().top;
    return Math.max(0, Math.min(24 * 60 - 15, Math.round(((y / HOUR) * 60) / 15) * 15));
  };
  return (
    <div className="clay shape-a overflow-hidden" style={style}>
      <div className="grid border-b border-line" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0,1fr))` }}>
        <div />
        {days.map((d) => {
          const key = dateStr(d);
          const decoration = appearance(key);
          return (
          <div key={key} className="px-2 py-3 text-center" style={decoration.style}
            onDragOver={(e) => { if (e.dataTransfer.types.includes(EMOJI_TYPE)) e.preventDefault(); }}
            onDrop={(e) => { dropEmoji(e, key); }}>
            <p className={cn("text-xs", !decoration.style && "text-muted")}>{format(d, "EEE")}</p>
            <div className="flex items-center justify-center gap-1">
              <DateEmoji emoji={decoration.emoji} />
              <DateColorButton date={d} onSelect={onDateColor} className={cn("num grid h-9 w-9 place-items-center rounded-full text-lg", isSameDay(d, now) && (decoration.style ? "font-bold ring-1 ring-current" : "bg-marigold font-bold shadow-raise"))} />
            </div>
            <div className="mt-1 flex flex-col gap-1">
              {occ.filter((o) => o.event.allDay && onDay(o, d)).map((o) => (
                <Chip key={o.key} o={o} compact />
              ))}
            </div>
          </div>
          );
        })}
      </div>
      <div ref={scroller} className="soft-scroll relative max-h-[calc(100dvh-330px)] min-h-[360px] overflow-y-auto">
        <div className="grid" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(0,1fr))`, height: HOUR * 24 }}>
          <div className="relative">
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="num absolute right-2 -translate-y-2 text-2xs text-muted" style={{ top: h * HOUR }}>
                {h === 0 ? "" : fmtTime(new Date(2000, 0, 1, h), h24)}
              </span>
            ))}
          </div>
          {days.map((d) => {
            const timed = occ.filter((o) => !o.event.allDay && onDay(o, d));
            const d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
            return (
              <div
                key={d.toISOString()}
                className="relative border-l border-line"
                style={appearance(dateStr(d)).style}
                onDoubleClick={(e) => {
                  const m = minutesAt(e, e.currentTarget);
                  const s = new Date(d0.getTime() + m * 60000);
                  openEvent({ start: dtStr(s), end: dtStr(new Date(s.getTime() + 3600000)) });
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dropEmoji(e, dateStr(d))) return;
                  const o = occ.find((x) => x.key === e.dataTransfer.getData("text/schedulr"));
                  if (o) move(o, new Date(d0.getTime() + minutesAt(e, e.currentTarget) * 60000));
                }}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="absolute inset-x-0 border-t border-line/70" style={{ top: h * HOUR }} />
                ))}
                {isSameDay(d, now) && (
                  <div className="pointer-events-none absolute inset-x-0 z-[2] h-0.5 bg-terracotta" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR }} aria-hidden />
                )}
                {columns(timed).map(({ o, col, cols }) => {
                  const s = parse(o.start), e = parse(o.end);
                  const top = Math.max(0, (s.getTime() - d0.getTime()) / 3600000) * HOUR;
                  const bottom = Math.min(24, (e.getTime() - d0.getTime()) / 3600000) * HOUR;
                  const color = cat(o.event.categoryId)?.color ?? "var(--terracotta)";
                  return (
                    <button
                      key={o.key}
                      type="button"
                      draggable
                      onDragStart={(ev) => ev.dataTransfer.setData("text/schedulr", o.key)}
                      onClick={() => openEvent(o.event)}
                      onDoubleClick={(ev) => ev.stopPropagation()}
                      className="press absolute z-[1] flex cursor-grab flex-col overflow-hidden rounded-[12px] bg-cream px-2 py-1 text-left shadow-raise"
                      style={{ top: top + 1, height: Math.max(22, bottom - top - 2), left: `calc(${(col / cols) * 100}% + 3px)`, width: `calc(${100 / cols}% - 6px)`, borderLeft: `4px solid ${color}` }}
                    >
                      <span className="truncate text-xs font-semibold text-ink">{o.event.title}</span>
                      <span className="num truncate text-2xs text-muted">
                        {fmtTime(s, h24)} to {fmtTime(e, h24)}
                        {o.conflict && ", overlaps"}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Agenda({ occ, onDateColor, appearance, dropEmoji }: DateControls & { occ: Occurrence[] }) {
  const h24 = useApp((s) => s.settings.clock24h ?? false);
  const openEvent = useApp((s) => s.openEvent);
  const cat = useCategory();
  const byDay = useMemo(() => {
    const m = new Map<string, Occurrence[]>();
    for (const o of occ) {
      const k = o.start.slice(0, 10);
      m.set(k, [...(m.get(k) ?? []), o]);
    }
    return [...m.entries()];
  }, [occ]);
  if (!byDay.length) return <CardGrid className="flex flex-col"><CustomCard view="calendar" id="agenda-empty" label="Agenda notices"><div className="clay shape-a p-8 text-muted">Nothing in the next 30 days.</div></CustomCard></CardGrid>;
  return (
    <CardGrid className="flex flex-col gap-4">
      {byDay.map(([k, items]) => {
        const decoration = appearance(k);
        return (
        <CustomCard key={k} view="calendar" id={`agenda-${k}`} label={relDay(parse(k))}>
        <section className="clay shape-b px-6 py-4">
          <div className="flex items-center gap-2 rounded-xl px-2" style={decoration.style}
            onDragOver={(e) => { if (e.dataTransfer.types.includes(EMOJI_TYPE)) e.preventDefault(); }}
            onDrop={(e) => { dropEmoji(e, k); }}>
            <DateEmoji emoji={decoration.emoji} />
            <DateColorButton date={parse(k)} onSelect={onDateColor} className="num grid h-8 w-8 place-items-center rounded-full" />
            <h2 className={cn("display text-xl", !decoration.style && "text-forest")}>{relDay(parse(k))}</h2>
          </div>
          <ul className="mt-2 divide-y divide-line">
            {items.map((o) => (
              <li key={o.key}>
                <button type="button" onClick={() => openEvent(o.event)} className="press flex w-full items-center gap-4 py-2.5 text-left">
                  <span className="num w-28 shrink-0 text-sm text-muted">{o.event.allDay ? "All day" : `${fmtTime(parse(o.start), h24)} to ${fmtTime(parse(o.end), h24)}`}</span>
                  <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: cat(o.event.categoryId)?.color ?? "var(--terracotta)" }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-md font-semibold text-ink">{o.event.title}</span>
                    <span className="block truncate text-sm text-muted">
                      {[o.event.kind === "meeting" ? "Meeting" : "", o.event.location, cat(o.event.categoryId)?.name].filter(Boolean).join(", ")}
                    </span>
                  </span>
                  {o.conflict && <TriangleAlert size={18} className="shrink-0 text-terracotta" aria-label="Overlaps another event" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
        </CustomCard>
        );
      })}
    </CardGrid>
  );
}

export default function CalendarPage() {
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const openEvent = useApp((s) => s.openEvent);
  const setSetting = useApp((s) => s.setSetting);
  const fail = useApp((s) => s.fail);
  const decorations = useApp((s) => s.settings.calendarDateDecorations);
  const legacyColors = useApp((s) => s.settings.calendarDateColors);
  const [dateEditor, setDateEditor] = useState<(CalendarDateDecoration & { date: Date }) | null>(null);
  const [dateSaving, setDateSaving] = useState(false);
  const [imageSources, setImageSources] = useState<Record<string, string | null>>({});
  const writes = useRef(Promise.resolve());
  const photoPreview = useFileSrc(dateEditor?.image);
  const move = useMove();

  useEffect(() => {
    const paths = new Set<string>();
    for (const { image } of Object.values(decorations ?? {})) {
      if (image && !image.startsWith("data:")) paths.add(image);
    }
    if (!paths.size) return;
    let active = true;
    Promise.all([...paths].map(async (path) => [path, await fileSrc(path)] as const))
      .then((entries) => { if (active) setImageSources(Object.fromEntries(entries)); })
      .catch(fail);
    return () => { active = false; };
  }, [decorations, fail]);

  function appearance(key: string) {
    const decoration = decorations?.[key];
    const color = decoration?.color === undefined ? legacyColors?.[key] : decoration.color;
    const path = decoration?.image;
    const image = path?.startsWith("data:") ? path : path && imageSources[path];
    const tint = color ?? "#fff8e8";
    const shade = `color-mix(in srgb, ${tint} 64%, transparent)`;
    return {
      emoji: decoration?.emoji,
      style: image
        ? { ...dateColorStyle(tint), backgroundImage: `linear-gradient(${shade}, ${shade}), url("${image}")`, backgroundSize: "cover", backgroundPosition: "center" }
        : dateColorStyle(color ?? undefined),
    };
  }

  function openDateColor(date: Date) {
    const key = dateStr(date);
    const decoration = decorations?.[key];
    const color = decoration?.color === undefined ? legacyColors?.[key] ?? null : decoration.color;
    setDateEditor({ ...decoration, date, color });
  }

  function updateDate(key: string, patch: CalendarDateDecoration) {
    const write = writes.current.then(async () => {
      const latest = useApp.getState().settings.calendarDateDecorations;
      await setSetting("calendarDateDecorations", { ...latest, [key]: { ...latest?.[key], ...patch } });
    });
    writes.current = write.catch(fail);
    return write;
  }

  function dropEmoji(event: DragEvent, key: string) {
    const emoji = event.dataTransfer.getData(EMOJI_TYPE);
    if (!DATE_EMOJI.some((item) => item.emoji === emoji)) return false;
    event.preventDefault();
    event.stopPropagation();
    void updateDate(key, { emoji });
    return true;
  }

  async function chooseDatePhoto() {
    const date = dateEditor?.date;
    try {
      const image = await pickImage();
      if (image) setDateEditor((current) => current && current.date === date ? { ...current, image } : current);
    } catch (error) {
      fail(error);
    }
  }

  async function saveDateDecoration() {
    if (!dateEditor || dateSaving) return;
    const { date, color, image, emoji } = dateEditor;
    setDateSaving(true);
    try {
      await updateDate(dateStr(date), { color, image: image ?? null, emoji: emoji ?? null });
      setDateEditor(null);
    } catch {
      // The queued write reports the error. Keep the draft available for retry.
    } finally {
      setDateSaving(false);
    }
  }

  const dateControls: DateControls = { onDateColor: openDateColor, appearance, dropEmoji };

  const { from, to, days, title } = useMemo(() => {
    if (view === "month") {
      const g = monthGrid(cursor);
      return { from: g[0], to: addDays(g[41], 1), days: [], title: format(cursor, "MMMM yyyy") };
    }
    if (view === "week") {
      const s = startOfWeek(cursor, { weekStartsOn: 1 });
      const ds = Array.from({ length: 7 }, (_, i) => addDays(s, i));
      return { from: s, to: addDays(s, 7), days: ds, title: `${format(s, "d MMM")} to ${format(addDays(s, 6), "d MMM yyyy")}` };
    }
    if (view === "day") {
      const s = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      return { from: s, to: addDays(s, 1), days: [s], title: format(s, "EEEE d MMMM yyyy") };
    }
    const s = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    return { from: s, to: addDays(s, 30), days: [], title: `From ${format(s, "d MMMM")}` };
  }, [view, cursor]);

  const occ = useOccurrences(from, to);
  const step = (n: number) =>
    setCursor((c) => (view === "month" ? addMonths(c, n) : view === "week" ? addWeeks(c, n) : addDays(c, n * (view === "agenda" ? 30 : 1))));

  return (
    <>
      <PageHeader title="Calendar" help={<><p>Month, week, day and agenda views of everything you have planned.</p><p>Drag an event to move it. A repeating event moves every repeat. Double-click an empty spot to add an event. A warning sign marks events that overlap.</p></>}>
        <Segmented
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: "month", label: "Month" },
            { value: "week", label: "Week" },
            { value: "day", label: "Day" },
            { value: "agenda", label: "Agenda" },
          ]}
        />
        <Button tone="primary" onClick={() => openEvent()}>
          <Plus size={18} /> New event
        </Button>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button tone="clay" size="icon" aria-label="Previous" onClick={() => step(-1)}>
          <ChevronLeft size={20} />
        </Button>
        <Button tone="clay" size="icon" aria-label="Next" onClick={() => step(1)}>
          <ChevronRight size={20} />
        </Button>
        <Button tone="clay" size="sm" onClick={() => setCursor(new Date())}>
          Today
        </Button>
        <h2 className="display ml-2 text-3xl text-forest" aria-live="polite">
          {title}
        </h2>
        <p className="ml-auto text-xs text-muted">Click a date number to decorate it.</p>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Drag emojis onto dates">
        <span className="mr-1 text-sm text-muted">Drag an emoji onto a date</span>
        {DATE_EMOJI.map(({ emoji, label }) => (
          <span key={emoji} role="img" aria-label={`Drag ${label}`} title={label} draggable
            className="grid h-8 w-8 cursor-grab place-items-center rounded-lg bg-cream-deep text-lg active:cursor-grabbing"
            onDragStart={(e) => { e.dataTransfer.setData(EMOJI_TYPE, emoji); e.dataTransfer.effectAllowed = "copy"; }}>
            {emoji}
          </span>
        ))}
      </div>
      {view === "month" && <CardGrid className="flex flex-col"><CustomCard view="calendar" id="month" label="Month calendar"><MonthView cursor={cursor} occ={occ} move={move} {...dateControls} /></CustomCard></CardGrid>}
      {(view === "week" || view === "day") && <CardGrid className="flex flex-col"><CustomCard view="calendar" id={view} label={`${view === "week" ? "Week" : "Day"} calendar`}><TimeGrid days={days} occ={occ} move={move} {...dateControls} /></CustomCard></CardGrid>}
      {view === "agenda" && <Agenda occ={occ} {...dateControls} />}
      {dateEditor && <Modal open onOpenChange={(open) => { if (!open && !dateSaving) setDateEditor(null); }} title="Decorate date" description={format(dateEditor.date, "EEEE d MMMM yyyy")}
        footer={<Button tone="forest" disabled={dateSaving} onClick={() => void saveDateDecoration()}>Save decorations</Button>}>
        <div className="grid gap-4">
          <div role="group" aria-label="Date color" className="flex flex-wrap items-center gap-2">
            {CARD_COLORS.map((color) => <button key={color} type="button" className="h-8 w-8 rounded-full ring-1 ring-line" style={{ backgroundColor: color }} aria-label={`Use ${color}`} aria-pressed={dateEditor.color === color} disabled={dateSaving} onClick={() => setDateEditor({ ...dateEditor, color })} />)}
            <Input className="w-14" type="color" aria-label="Custom date color" value={dateEditor.color ?? CARD_COLORS[0]} disabled={dateSaving} onChange={(e) => setDateEditor({ ...dateEditor, color: e.target.value })} />
            <Button tone="ghost" size="sm" disabled={dateSaving || !dateEditor.color} onClick={() => setDateEditor({ ...dateEditor, color: null })}>Reset color</Button>
          </div>
          {dateEditor.image && photoPreview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoPreview} alt="Date photo preview" className="max-h-36 w-full rounded-xl object-cover" />
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button tone="clay" size="sm" disabled={dateSaving} onClick={() => void chooseDatePhoto()}><ImagePlus size={16} /> Choose photo</Button>
            {dateEditor.image && <Button tone="ghost" size="sm" disabled={dateSaving} onClick={() => setDateEditor({ ...dateEditor, image: null })}>Remove photo</Button>}
          </div>
          <div role="group" aria-label="Date emoji" className="flex flex-wrap items-center gap-1.5">
            {DATE_EMOJI.map(({ emoji, label }) => <Button key={emoji} tone={dateEditor.emoji === emoji ? "forest" : "ghost"} size="iconSm" aria-label={label} aria-pressed={dateEditor.emoji === emoji} disabled={dateSaving} onClick={() => setDateEditor({ ...dateEditor, emoji })}><span aria-hidden className="text-lg">{emoji}</span></Button>)}
            <Button tone="ghost" size="sm" disabled={dateSaving || !dateEditor.emoji} onClick={() => setDateEditor({ ...dateEditor, emoji: null })}>Remove emoji</Button>
          </div>
        </div>
      </Modal>}
    </>
  );
}
