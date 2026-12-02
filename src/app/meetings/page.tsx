"use client";
import { addDays } from "date-fns";
import { ListOrdered, MapPin, Plus, Users, Video } from "@/components/icons";
import { EventList } from "@/components/EventList";
import { CardGrid, CustomCard } from "@/components/CustomCard";
import { PageHeader } from "@/components/Shell";
import { Button, Segmented, SectionTitle } from "@/components/ui";
import { useOccurrences } from "@/components/widgets/calendar";
import { openUrl } from "@/lib/api";
import { countdown, fmtTime, parse, relDay } from "@/lib/dates";
import { useNow } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import { useState } from "react";

type Range = "week" | "month" | "quarter" | "all";

const RANGES: Record<Exclude<Range, "all">, { days: number; title: string }> = {
  week: { days: 7, title: "Next 7 days" },
  month: { days: 30, title: "Next 30 days" },
  quarter: { days: 90, title: "Next 3 months" },
};

export default function MeetingsPage() {
  const openEvent = useApp((s) => s.openEvent);
  const h24 = useApp((s) => s.settings.clock24h ?? false);
  const [range, setRange] = useState<Range>("week");
  const now = useNow(30_000);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = range === "all" ? 7 : RANGES[range].days;
  const occ = useOccurrences(today, addDays(today, days)).filter((o) => o.event.kind === "meeting" && parse(o.end) > now);
  return (
    <>
      <PageHeader title="Meetings" help={<><p>Filter upcoming meetings by date, with the people, agenda and a Join button for the meeting link.</p><p>Choose All saved to search every meeting you have created.</p></>}>
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <Segmented
            label="Meeting date range"
            value={range}
            onChange={setRange}
            options={[
              { value: "week", label: "Next 7 days" },
              { value: "month", label: "Next 30 days" },
              { value: "quarter", label: "Next 3 months" },
              { value: "all", label: "All saved" },
            ]}
          />
          <Button tone="primary" onClick={() => openEvent({ kind: "meeting" })} className="shrink-0">
            <Plus size={18} /> New meeting
          </Button>
        </div>
      </PageHeader>
      {range === "all" ? (
        <EventList kind="meeting" />
      ) : (
        <>
          <SectionTitle className="mb-3">{RANGES[range].title}</SectionTitle>
          {occ.length === 0 ? (
            <CardGrid className="flex flex-col"><CustomCard view="meetings" id="empty-range" label="Meeting notices"><p className="clay shape-a px-7 py-6 text-muted">No meetings in this date range.</p></CustomCard></CardGrid>
          ) : (
            <CardGrid className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {occ.map((o) => {
                const s = parse(o.start), e = parse(o.end);
                const agenda = o.event.agenda.split("\n").map((l) => l.trim()).filter(Boolean);
                return (
                  <CustomCard key={o.key} view="meetings" id={o.key} label={o.event.title}>
                  <article className="clay shape-b clay-lift flex flex-col px-6 py-5">
                    <p className="text-sm font-semibold text-terracotta">
                      {relDay(s, now)}, {fmtTime(s, h24)} to {fmtTime(e, h24)}
                    </p>
                    <h3 className="display mt-1 text-2xl leading-snug text-forest">{o.event.title}</h3>
                    <p className="num mt-0.5 text-sm text-muted">{s <= now ? "Happening now" : countdown(s, now)}</p>
                    {o.event.participants.length > 0 && (
                      <p className="mt-3 flex items-start gap-2 text-sm text-ink">
                        <Users size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />
                        {o.event.participants.map((p) => p.name || p.email).join(", ")}
                      </p>
                    )}
                    {o.event.location && (
                      <p className="mt-1.5 flex items-start gap-2 text-sm text-ink">
                        <MapPin size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden /> {o.event.location}
                      </p>
                    )}
                    {agenda.length > 0 && (
                      <div className="mt-2 flex items-start gap-2 text-sm text-ink">
                        <ListOrdered size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />
                        <ol className="list-inside list-decimal">
                          {agenda.slice(0, 4).map((a, i) => (
                            <li key={i}>{a}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      {o.event.meetingUrl && (
                        <Button tone="forest" size="sm" onClick={() => openUrl(o.event.meetingUrl)}>
                          <Video size={15} /> Join
                        </Button>
                      )}
                      <Button tone="clay" size="sm" onClick={() => openEvent(o.event)}>
                        Details
                      </Button>
                    </div>
                  </article>
                  </CustomCard>
                );
              })}
            </CardGrid>
          )}
        </>
      )}
    </>
  );
}
