"use client";

import { getStartOfWeek, WeeklyView } from "@/components/DailyStatus/WeeklyView";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ProMessage";
import { getDailyStatus, getDailyRangeStatus, updateDailyStatus } from "@/db/dailyAction";
import logger from "@/lib/logger/Logger";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import DailySummary from "@/components/DailyStatus/DailySummary";
import WorkoutEditor, { type WorkoutItemData } from "@/components/DailyStatus/WorkoutEditor";
import Content from "@/components/Content";
import { NeuPanel } from "@/components/ui/neu-panel";
import type { ActionFailure } from "@/lib/server/actionResult";

export type WorkoutSetData = {
  reps?: number | null;
  weight?: number | null;
  order?: number | null;
  calories: number;
  duration: number;
};

export type WorkoutData = {
  name: string;
  sets: WorkoutSetData[];
};

export type DailyData = {
  createdAt?: Date;
  date?: Date;
  typingCount?: number;
  stepCount?: number;
  workouts?: WorkoutData[];
};

export interface WorkoutSet {
  id: number;
  duration: number;
  reps: number;
  order?: number;
  weight?: number;
  calories: number;
  workoutItemId: number;
}

export interface WorkoutItem {
  id: number;
  createdAt?: Date;
  name: string;
  exerciseId: number;
  dailyStatId: number;
  sets: WorkoutSet[];
}

export interface DailyStatus {
  id: number;
  date: Date;
  typingCount: number;
  stepCount: number;
  createdAt: Date;
  updatedAt: Date;
  workouts: WorkoutItem[];
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

type ReadState<T> = { key: string; data: T } | { key: string; error: ActionFailure };

function previousReadFailure(read: ReadState<unknown> | undefined, resourceKey: string) {
  if (
    read &&
    "error" in read &&
    read.error.status === "temporary_failure" &&
    read.key.startsWith(`${resourceKey}:`)
  ) {
    return read.error;
  }
}

function Daily() {
  const searchParams = useSearchParams();
  const requestedDate = searchParams.get("date") ?? "";
  const date = new Date(`${requestedDate}T00:00:00Z`);
  const selectedDateKey =
    Number.isFinite(date.getTime()) && dateKey(date) === requestedDate
      ? requestedDate
      : dateKey(new Date());
  const selectedDate = useMemo(() => new Date(`${selectedDateKey}T00:00:00Z`), [selectedDateKey]);
  const [browsedWeek, setBrowsedWeek] = useState<{ fromDate: string; start: Date }>();
  const weekStart =
    browsedWeek?.fromDate === selectedDateKey ? browsedWeek.start : getStartOfWeek(selectedDate);
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
  const weekStartKey = dateKey(weekStart);
  const weekEndKey = dateKey(weekEnd);
  const [refreshCount, setRefreshCount] = useState(0);
  const [weekRetry, setWeekRetry] = useState(0);
  const [daily, setDaily] = useState<ReadState<DailyData | null>>();
  const [weekly, setWeekly] = useState<ReadState<DailyData[]>>();
  const [editorDate, setEditorDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saveError, setSaveError] = useState("");
  const savingRef = useRef(false);
  const dailyKey = `${selectedDateKey}:${refreshCount}`;
  const weeklyKey = `${weekStartKey}:${refreshCount}:${weekRetry}`;
  const currentDaily = daily?.key === dailyKey ? daily : undefined;
  const currentWeekly = weekly?.key === weeklyKey ? weekly : undefined;
  const dailyError = currentDaily && "error" in currentDaily ? currentDaily.error : undefined;
  const weeklyError = currentWeekly && "error" in currentWeekly ? currentWeekly.error : undefined;
  const dailyRetry = !currentDaily && previousReadFailure(daily, selectedDateKey);
  const weeklyRetry = !currentWeekly && previousReadFailure(weekly, weekStartKey);
  const visibleDailyError = dailyError || dailyRetry;
  const visibleWeeklyError = weeklyError || weeklyRetry;

  useEffect(() => {
    let active = true;
    getDailyStatus(selectedDateKey)
      .then((result) => {
        if (!active) return;
        setDaily(
          result.status === "success"
            ? { key: dailyKey, data: result.data }
            : { key: dailyKey, error: result }
        );
      })
      .catch((error) => {
        logger.error("获取训练数据失败", error);
        if (active) {
          setDaily({
            key: dailyKey,
            error: { status: "temporary_failure", message: "暂时无法读取当天记录" },
          });
        }
      });
    return () => {
      active = false;
    };
  }, [dailyKey, selectedDateKey]);

  useEffect(() => {
    let active = true;
    getDailyRangeStatus(weekStartKey, weekEndKey)
      .then((result) => {
        if (!active) return;
        setWeekly(
          result.status === "success"
            ? { key: weeklyKey, data: result.data }
            : { key: weeklyKey, error: result }
        );
      })
      .catch((error) => {
        logger.error("获取周训练数据失败", error);
        if (active) {
          setWeekly({
            key: weeklyKey,
            error: { status: "temporary_failure", message: "暂时无法读取本周记录" },
          });
        }
      });
    return () => {
      active = false;
    };
  }, [weekStartKey, weekEndKey, weeklyKey]);

  const handleSubmit = async (data: WorkoutItemData) => {
    if (!editorDate || savingRef.current) return;
    savingRef.current = true;
    setLoading(true);
    setSaveError("");
    try {
      const result = await updateDailyStatus({
        date: editorDate,
        workouts: [
          {
            name: data.workoutItemName || "随便动动",
            sets: Array.from({ length: data.sets || 0 }, () => ({
              reps: data.reps || 0,
              duration: data.duration_minutes,
              calories: data.calories_burned,
              weight: data.weight_kg,
              order: data.sets,
            })),
          },
        ],
      });
      if (result.status !== "success") {
        setSaveError(result.message);
        return;
      }
      setEditorDate(null);
      setRefreshCount((count) => count + 1);
      toast.success("训练数据已保存");
    } catch (error) {
      logger.error("保存训练数据失败", error);
      setRefreshCount((count) => count + 1);
      setSaveError("暂时无法确认保存结果，请核对所选日期的记录后再提交。");
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <Content>
      <main className="flex flex-col gap-2">
        <h1 className="sr-only">每日训练</h1>
        <div>
          <Button
            disabled={!currentDaily || Boolean(dailyError)}
            onClick={() => {
              setSaveError("");
              setEditorDate(selectedDateKey);
            }}
          >
            添加新训练
          </Button>
        </div>
        <WeeklyView
          loading={!currentWeekly && !weeklyRetry}
          weeklyStatus={currentWeekly && "data" in currentWeekly ? currentWeekly.data : []}
          onWeekChanged={(start) => setBrowsedWeek({ fromDate: selectedDateKey, start })}
          selectedDate={selectedDate}
        />
        {visibleWeeklyError ? (
          <NeuPanel>
            <p role="alert">{visibleWeeklyError.message}</p>
            {visibleWeeklyError.status === "temporary_failure" ? (
              <Button
                className="self-start"
                loading={Boolean(weeklyRetry)}
                onClick={() => setWeekRetry((count) => count + 1)}
              >
                重试读取本周记录
              </Button>
            ) : null}
          </NeuPanel>
        ) : null}
        {visibleDailyError ? (
          <NeuPanel>
            <p role="alert">{visibleDailyError.message}</p>
            {visibleDailyError.status === "temporary_failure" ? (
              <Button
                loading={Boolean(dailyRetry)}
                onClick={() => setRefreshCount((count) => count + 1)}
              >
                重试
              </Button>
            ) : null}
          </NeuPanel>
        ) : (
          <DailySummary
            dailyData={currentDaily && "data" in currentDaily ? currentDaily.data : undefined}
            loading={!currentDaily}
          />
        )}
        {editorDate ? (
          <WorkoutEditor
            visible
            date={editorDate}
            error={saveError}
            onSubmit={handleSubmit}
            onClose={() => {
              if (!savingRef.current) setEditorDate(null);
            }}
            loading={loading}
          />
        ) : null}
      </main>
    </Content>
  );
}

export default Daily;
