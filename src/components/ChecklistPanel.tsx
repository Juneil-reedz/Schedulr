"use client";

import { useId, useState, type ReactNode } from "react";
import { Button } from "./ui";

export function ChecklistPanel({ title, completed, total, busy, children }: {
  title: string;
  completed: number;
  total: number;
  busy?: boolean;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(true);
  const panelId = useId();

  return (
    <section className="mt-4 border-t border-line pt-3" aria-label={`Checklist for ${title}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold text-ink">Checklist <span className="text-sm font-normal text-muted">{completed}/{total}</span></h4>
        <Button tone="ghost" size="sm" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Hide checklist" : "Show checklist"}
        </Button>
      </div>
      <div id={panelId} hidden={!expanded} aria-busy={busy}>
        {children}
      </div>
    </section>
  );
}
