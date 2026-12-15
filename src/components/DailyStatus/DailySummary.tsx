import type { DailyData } from "@/app/daily/page";
import { NeuSurface } from "@/components/ui/neu-surface";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import WorkoutCard from "./WorkoutCard";
import Tag from "@/components/Tag";

interface Props {
  dailyData?: DailyData | null;
  loading: boolean;
}

const emptyTraining = "所选日期暂无训练";

export function DailySummarySkeleton() {
  return (
    <NeuSurface elevation="flat" className="p-[var(--spacing-panel-inset-default)]">
      <LoadingStatus>正在读取当天训练记录…</LoadingStatus>
      <div aria-busy="true" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-6 w-12" />
          <Skeleton className="h-6 w-12" />
        </div>
        <div className="w-full max-w-sm space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>
    </NeuSurface>
  );
}

function DailySummary({ dailyData, loading }: Props) {
  if (loading) return <DailySummarySkeleton />;
  if (!dailyData) {
    return <p className="p-[var(--spacing-panel-inset-default)]">{emptyTraining}</p>;
  }

  const workouts = dailyData.workouts ?? [];

  return (
    <div className="space-y-3 p-[var(--spacing-panel-inset-default)]">
      <div className="flex flex-wrap items-center gap-2">
        {dailyData.stepCount != null ? <Tag>{dailyData.stepCount} 步</Tag> : null}
        {dailyData.typingCount != null ? <Tag>键入 {dailyData.typingCount} 次</Tag> : null}
      </div>
      {workouts.length > 0 ? (
        <div className="flex flex-wrap">
          {workouts.map((workout) => (
            <WorkoutCard key={workout.name} data={workout} />
          ))}
        </div>
      ) : (
        <p>{emptyTraining}</p>
      )}
    </div>
  );
}

export default DailySummary;
