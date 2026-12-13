import { CircleAlert, CloudOff, CloudUpload } from "lucide-react";
import { NeuSurface } from "@/components/ui/neu-surface";
import { Button } from "@/components/ui/button";
import { LoadingStatus } from "@/components/ui/skeleton";
import { formatDateHeading } from "@/lib/pomodoro/calendar";
import type { PomodoroHistoryRecord } from "@/types/pomodoro";
import PomodoroList from "./PomodoroList";
import { PomodoroHistoryRowsSkeleton } from "./PomodoroLoading";

interface PomodoroHistoryPanelProps {
  selectedDateKey: string;
  todayKey: string;
  timeZone: string;
  records: PomodoroHistoryRecord[];
  loading: boolean;
  error: string | null;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  pausedReason: string | null;
  onRetry: () => void;
}

export default function PomodoroHistoryPanel({
  selectedDateKey,
  todayKey,
  timeZone,
  records,
  loading,
  error,
  pendingCount,
  failedCount,
  conflictCount,
  pausedReason,
  onRetry,
}: PomodoroHistoryPanelProps) {
  const heading = formatDateHeading(selectedDateKey, todayKey);
  return (
    <section className="flex h-full min-h-0 flex-col gap-3" aria-labelledby="history-title">
      <h2 id="history-title" className="sr-only">
        番茄钟历史
      </h2>
      <div className="shrink-0 space-y-3" aria-live="polite" aria-atomic="true">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <NeuSurface className="px-3 py-1 text-base font-semibold">{heading.full}</NeuSurface>
            {heading.relative ? (
              <NeuSurface className="px-3 py-1 text-base font-semibold">
                {heading.relative}
              </NeuSurface>
            ) : null}
          </div>
          <p className="text-sm opacity-70">按 {timeZone} 的结束日期归档</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm" role="status">
          <span className="flex items-center gap-1 text-status-warning">
            <CloudUpload aria-hidden="true" size={17} />
            {pendingCount} 条待同步
          </span>
          <span className="flex items-center gap-1 text-destructive">
            <CloudOff aria-hidden="true" size={17} />
            {failedCount} 条失败
          </span>
          <span className="flex items-center gap-1 text-slate-700">
            <CircleAlert aria-hidden="true" size={17} />
            {conflictCount} 条冲突
          </span>
        </div>
        {pausedReason ? <p className="text-sm text-destructive">{pausedReason}</p> : null}
      </div>
      <LoadingStatus>{loading ? "正在读取这一天的历史记录…" : ""}</LoadingStatus>
      <div
        className="history-scroll min-h-0 flex-1 space-y-3 overflow-y-auto hide-scrollbar"
        aria-busy={loading || undefined}
      >
        {loading && !error && records.length === 0 ? <PomodoroHistoryRowsSkeleton /> : null}
        {error ? (
          <NeuSurface className="flex flex-col items-start gap-2 p-6">
            <p className="text-destructive" role="alert">
              {error}
            </p>
            <Button loading={loading} onClick={onRetry}>
              重试读取历史
            </Button>
          </NeuSurface>
        ) : null}
        {(!loading && !error) || records.length > 0 ? (
          <PomodoroList dataSource={records} timeZone={timeZone} />
        ) : null}
      </div>
    </section>
  );
}
