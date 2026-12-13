import React from "react";
import type { DailyData } from "@/app/daily/page";
import { NeuSurface } from "@/components/ui/neu-surface";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import WorkoutCard from "./WorkoutCard";
import Tag from "@/components/Tag";
import dayjs from "dayjs";

interface Props {
  dailyData?: DailyData | null;
  loading: boolean;
}

export function DailySummarySkeleton() {
  return (
    <NeuSurface elevation="flat">
      <LoadingStatus>正在读取当天训练记录…</LoadingStatus>
      <div aria-busy="true" className="space-y-3">
        <div className="flex flex-wrap justify-between gap-1">
          <Skeleton className="h-6 w-36" />
          <div className="flex items-center gap-1">
            <Skeleton className="h-6 w-12" />
            <Skeleton className="h-6 w-12" />
          </div>
        </div>
        <div className="w-full max-w-sm space-y-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      </div>
    </NeuSurface>
  );
}

function DailySummary({ dailyData, loading = false }: Props) {
  if (loading) return <DailySummarySkeleton />;
  if (!dailyData) {
    return <NeuSurface>所选日期暂无训练</NeuSurface>;
  }

  return (
    <NeuSurface elevation="flat">
      <div className="flex justify-between">
        <Tag>{dayjs(new Date(dailyData.createdAt!)).format("YYYY-MM-DD HH:mm:ss")}</Tag>
        <div className="flex items-center gap-1 py-1!">
          {/* <Footprints className="w-4 h-4" /> */}
          <Tag className="text-slate-700" icon="FootPrint">
            {dailyData.stepCount}
          </Tag>
          {/* <PenLine className="w-4 h-4" /> */}
          <Tag icon="Border_Color" className="text-slate-700">
            {dailyData.typingCount}
          </Tag>
        </div>
      </div>

      <div className="flex">
        {(dailyData.workouts || []).map((w) => {
          return <WorkoutCard key={w.name} data={w} />;
        })}
      </div>
    </NeuSurface>
  );
}

export default DailySummary;
