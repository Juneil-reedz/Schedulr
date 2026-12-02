"use client";

import { cloneElement, useRef, useState, type CSSProperties, type DragEvent, type ReactElement } from "react";
import { ChevronLeft, ChevronRight, GripVertical, ImagePlus, Palette, RotateCcw, X } from "@/components/icons";
import { pickImage } from "@/lib/api";
import { useFileSrc } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import type { CardPreference } from "@/lib/types";
import { cn } from "./ui";

export const CARD_COLORS = ["#fff8e8", "#f6d7c6", "#f5e0a8", "#d9e8d0", "#d9e8ed", "#e6d9ed"];
const EMPTY_PREFERENCES: Record<string, CardPreference> = {};

type SurfaceProps = { className?: string; style?: CSSProperties };
let preferenceWrites = Promise.resolve();

function updateCardPreferences(change: (latest: Record<string, CardPreference>) => Record<string, CardPreference>) {
  preferenceWrites = preferenceWrites.then(async () => {
    const { settings, setSetting } = useApp.getState();
    await setSetting("cardPreferences", change(settings.cardPreferences ?? EMPTY_PREFERENCES));
  }).catch((error) => useApp.getState().fail(error));
  return preferenceWrites;
}

export function CardGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div data-card-container className={className}>{children}</div>;
}

export function CustomCard({
  view,
  id,
  label,
  children,
  className,
  defaultSpan = 1,
  fixedSlot = false,
}: {
  view: string;
  id: string;
  label: string;
  children: ReactElement<SurfaceProps>;
  className?: string;
  defaultSpan?: 1 | 2 | 3;
  fixedSlot?: boolean;
}) {
  const key = `${view}:${id}`;
  const storedPreferences = useApp((s) => s.settings.cardPreferences);
  const preferences = storedPreferences ?? EMPTY_PREFERENCES;
  const fail = useApp((s) => s.fail);
  const preference = preferences[key] ?? {};
  const image = useFileSrc(preference.image);
  const [open, setOpen] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  const save = (patch: Partial<CardPreference>) =>
    updateCardPreferences((latest) => ({ ...latest, [key]: { ...latest[key], ...patch } }));

  const chooseImage = async () => {
    try {
      const picked = await pickImage();
      if (picked) await save({ image: picked });
    } catch (error) {
      fail(error);
    }
  };

  const orderedKeys = (container: Element) => Array.from(container.querySelectorAll<HTMLElement>("[data-card-key]"))
    .filter((node) => node.closest("[data-card-container]") === container)
    .sort((a, b) => Number(a.style.order || 0) - Number(b.style.order || 0))
    .map((node) => node.dataset.cardKey!)
    .filter(Boolean);

  const saveOrder = (keys: string[]) => updateCardPreferences((latest) => {
    const next = { ...latest };
    keys.forEach((cardKey, order) => {
      next[cardKey] = { ...next[cardKey], order };
    });
    return next;
  });

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const active = event.dataTransfer.getData("text/schedulr-card");
    if (!active || active === key) return;
    const container = event.currentTarget.closest("[data-card-container]");
    if (!container) return;
    const keys = orderedKeys(container);
    const from = keys.indexOf(active);
    const to = keys.indexOf(key);
    if (from < 0 || to < 0) return;
    keys.splice(from, 1);
    keys.splice(to, 0, active);
    saveOrder(keys);
  };

  const move = (offset: -1 | 1) => {
    const container = card.current?.closest("[data-card-container]");
    if (!container) return;
    const keys = orderedKeys(container);
    const from = keys.indexOf(key);
    const to = from + offset;
    if (from < 0 || to < 0 || to >= keys.length) return;
    [keys[from], keys[to]] = [keys[to], keys[from]];
    saveOrder(keys);
  };

  const reset = () => {
    setOpen(false);
    void updateCardPreferences((latest) => {
      const next = { ...latest };
      delete next[key];
      return next;
    });
  };

  const customStyle: CSSProperties = {
    ...children.props.style,
    ...(preference.color ? { backgroundColor: preference.color, ["--clay-fill" as string]: preference.color } : {}),
    ...(image ? {
      backgroundImage: `linear-gradient(color-mix(in srgb, ${preference.color ?? "var(--cream)"} 76%, transparent), color-mix(in srgb, ${preference.color ?? "var(--cream)"} 76%, transparent)), url("${image}")`,
      backgroundPosition: "center",
      backgroundSize: "cover",
    } : {}),
  };
  const surface = cloneElement(children, {
    className: cn(children.props.className, image && "card-picture"),
    style: customStyle,
  });

  return (
    <div
      ref={card}
      data-card-key={key}
      className={cn("custom-card group/card relative min-w-0", open && "z-30", className)}
      style={{ order: fixedSlot ? undefined : preference.order, ["--card-span" as string]: defaultSpan }}
      onDragOver={(event) => { if (event.dataTransfer.types.includes("text/schedulr-card")) event.preventDefault(); }}
      onDrop={drop}
    >
      {surface}
      <div className="card-tools absolute right-2 top-0 z-20 flex -translate-y-1/2 items-center gap-1 rounded-[13px] bg-cream/95 p-1 shadow-raise transition-opacity focus-within:opacity-100">
        <button
          type="button"
          draggable
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/schedulr-card", key);
          }}
          className="grid h-8 w-8 cursor-grab place-items-center rounded-[10px] text-muted hover:bg-cream-deep active:cursor-grabbing"
          aria-label={`Drag ${label}`}
          title="Drag to reorder"
        >
          <GripVertical size={16} />
        </button>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-8 w-8 place-items-center rounded-[10px] text-muted hover:bg-cream-deep"
          aria-expanded={open}
          aria-label={`Customize ${label}`}
          title="Color or picture"
        >
          <Palette size={15} />
        </button>
      </div>
      {open && (
        <div className="absolute right-2 top-[52px] z-30 w-52 rounded-[18px] bg-cream p-3 shadow-raise ring-1 ring-line">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-ink">Card background</p>
            <button type="button" onClick={() => setOpen(false)} className="grid h-7 w-7 place-items-center rounded-full hover:bg-cream-deep" aria-label="Close">
              <X size={14} />
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {CARD_COLORS.map((color) => (
              <button key={color} type="button" onClick={() => save({ color })} className="h-7 w-7 rounded-full shadow-sunk ring-1 ring-line" style={{ background: color }} aria-label={`Use ${color}`} />
            ))}
          </div>
          <div className="mt-3 grid gap-1">
            <div className="grid grid-cols-2 gap-1" role="group" aria-label={`Move ${label}`}>
              <button type="button" onClick={() => move(-1)} className="flex items-center justify-center gap-1 rounded-[12px] px-2 py-2 text-sm font-semibold text-ink hover:bg-cream-deep">
                <ChevronLeft size={15} /> Earlier
              </button>
              <button type="button" onClick={() => move(1)} className="flex items-center justify-center gap-1 rounded-[12px] px-2 py-2 text-sm font-semibold text-ink hover:bg-cream-deep">
                Later <ChevronRight size={15} />
              </button>
            </div>
            <button type="button" onClick={chooseImage} className="flex items-center gap-2 rounded-[12px] px-2 py-2 text-sm font-semibold text-ink hover:bg-cream-deep">
              <ImagePlus size={15} /> Choose picture
            </button>
            <button type="button" onClick={() => save({ color: null, image: null })} className="flex items-center gap-2 rounded-[12px] px-2 py-2 text-sm font-semibold text-muted hover:bg-cream-deep">
              <RotateCcw size={15} /> Reset background
            </button>
            <button type="button" onClick={reset} className="flex items-center gap-2 rounded-[12px] px-2 py-2 text-sm font-semibold text-muted hover:bg-cream-deep">
              <RotateCcw size={15} /> Reset card
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
