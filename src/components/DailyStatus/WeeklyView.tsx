"use client";

import type { DailyData } from "@/app/daily/page";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CalendarDays, Check, ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

interface WeeklyViewProps {
  loading: boolean;
  weeklyStatus?: DailyData[];
  selectedDate: Date;
  onSelectDate: (dateKey: string) => void;
  onToday: () => void;
  feedback?: ReactNode;
}

const monthDay = new Intl.DateTimeFormat("zh-CN", {
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
const yearMonthDay = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone: "UTC" });

export function offsetDate(date: Date, days: number) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

export function getStartOfWeek(date: Date) {
  const start = offsetDate(date, -date.getUTCDay());
  start.setUTCHours(0, 0, 0, 0);
  return start;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function WeeklyView({
  loading,
  weeklyStatus,
  selectedDate,
  onSelectDate,
  onToday,
  feedback,
}: WeeklyViewProps) {
  const start = getStartOfWeek(selectedDate);
  const end = offsetDate(start, 6);
  const endFormat = start.getUTCFullYear() === end.getUTCFullYear() ? monthDay : yearMonthDay;
  const selectedKey = dateKey(selectedDate);
  const firstLoad = loading && weeklyStatus === undefined && !feedback;
  const weekShift = (days: number) => onSelectDate(dateKey(offsetDate(selectedDate, days)));

  return (
    <section aria-labelledby="training-week" className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <Button size="icon" aria-label="上一周" onClick={() => weekShift(-7)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <h2 id="training-week" className="text-center text-sm font-semibold">
            {yearMonthDay.format(start)} – {endFormat.format(end)}
          </h2>
          <Button size="icon" aria-label="下一周" onClick={() => weekShift(7)}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <Button onClick={onToday}>
          <CalendarDays aria-hidden="true" />
          回到今天
        </Button>
      </div>

      <LoadingStatus>{firstLoad ? "正在读取本周训练记录…" : ""}</LoadingStatus>
      <div className="grid min-w-0 grid-cols-7 gap-1 sm:gap-2" aria-busy={loading || undefined}>
        {Array.from({ length: 7 }, (_, index) => {
          const date = offsetDate(start, index);
          const key = dateKey(date);
          const selected = key === selectedKey;
          const workouts = weeklyStatus?.find(
            (status) => status.date && dateKey(status.date) === key
          )?.workouts;
          const sets = workouts?.flatMap((workout) => workout.sets) ?? [];
          const totalMinutes = sets.reduce((total, set) => total + set.duration, 0);
          const dateLabel = `${yearMonthDay.format(date)} ${weekday.format(date)}`;

          return (
            <Button
              key={key}
              variant={selected ? "primary" : "default"}
              aria-label={
                workouts?.length
                  ? `${dateLabel}，${workouts.length} 项训练，${totalMinutes} 分钟`
                  : dateLabel
              }
              aria-pressed={selected}
              onClick={() => onSelectDate(key)}
              className="h-auto min-h-16 w-full min-w-0 flex-col justify-start gap-2 px-0.5 py-2 sm:px-2"
            >
              <span className="flex w-full min-w-0 flex-col items-center gap-0.5 sm:flex-row sm:justify-center sm:gap-1">
                <span className="text-xs">{weekday.format(date)}</span>
                <time dateTime={key} className="inline-flex items-center gap-0.5 text-xs">
                  {date.getUTCDate()}
                  {selected ? <Check aria-hidden="true" /> : null}
                </time>
              </span>
              {firstLoad ? (
                <Skeleton className="h-1 w-2/3" />
              ) : sets.length ? (
                <span
                  aria-hidden="true"
                  className="flex w-full min-w-0 flex-wrap justify-center gap-1"
                >
                  {sets.map((set, setIndex) => (
                    <span
                      key={setIndex}
                      style={{ width: Math.max(4, set.duration / 2) }}
                      className={cn(
                        "h-1 max-w-full rounded-full",
                        selected ? "bg-primary-foreground" : "bg-primary"
                      )}
                    />
                  ))}
                </span>
              ) : null}
            </Button>
          );
        })}
      </div>
      {feedback}
    </section>
  );
}
