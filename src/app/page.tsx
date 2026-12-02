"use client";
import { CardGrid, CustomCard } from "@/components/CustomCard";
import { FeaturedFrame } from "@/components/widgets/featured";
import { DayAgenda, MiniCalendar } from "@/components/widgets/calendar";
import { PinnedBand, QuoteCard } from "@/components/widgets/notes";
import { ReminderPlayer } from "@/components/widgets/reminder";
import { ClockTile, FocusTile, QuickTiles, StatsTile, WeatherTile } from "@/components/widgets/small";
import { useApp } from "@/lib/store";

const cards = [
  { id: "featured", label: "Featured schedule", Widget: FeaturedFrame },
  { id: "stats", label: "Task statistics", Widget: StatsTile },
  { id: "calendar", label: "Mini calendar", Widget: MiniCalendar },
  { id: "clock", label: "Clock", Widget: ClockTile },
  { id: "reminders", label: "Reminder player", Widget: ReminderPlayer },
  { id: "quick-actions", label: "Quick actions", Widget: QuickTiles },
  { id: "agenda", label: "Day agenda", Widget: DayAgenda },
  { id: "weather", label: "Weather", Widget: WeatherTile },
  { id: "focus", label: "Focus modes", Widget: FocusTile },
  { id: "quote", label: "Quote", Widget: QuoteCard },
  { id: "pinned-note", label: "Pinned note", Widget: PinnedBand },
];

export default function Dashboard() {
  const preferences = useApp((s) => s.settings.cardPreferences);
  const ordered = cards
    .map((card, index) => ({ ...card, order: preferences?.[`dashboard:${card.id}`]?.order ?? index }))
    .sort((a, b) => a.order - b.order);

  function card(slot: number, className: string, surfaceClassName?: string) {
    const { id, label, Widget } = ordered[slot];
    return <CustomCard key={id} view="dashboard" id={id} label={label} className={className} fixedSlot><Widget className={surfaceClassName} /></CustomCard>;
  }

  return (
    <CardGrid className="floaty">
      <h1 className="sr-only">Dashboard</h1>
      <div className="board">
        <div className="col col-a">
          {card(0, "o-1", "min-h-[300px] sm:min-h-[400px] lg:min-h-[500px]")}
          <div className="o-5 flex items-stretch gap-5 max-[479px]:flex-col">
            {card(1, ordered[1].id === "stats" ? "w-[138px] shrink-0 max-[479px]:w-full" : "flex-1", "h-full")}
            {card(2, "min-w-0 flex-1", "h-full")}
          </div>
        </div>
        <div className="col col-b">
          {card(3, "o-3")}
          {card(4, "o-4")}
          {card(5, "o-8")}
          {card(6, "o-day")}
        </div>
        <div className="col col-c">
          {card(7, "o-2")}
          {card(8, "o-6")}
          {card(9, "o-7")}
        </div>
      </div>
      {card(10, "mt-7")}
    </CardGrid>
  );
}
