"use client";

import { getStartOfWeek, offsetDate, WeeklyView } from "@/components/DailyStatus/WeeklyView";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "@/components/ProMessage";
import { getDailyStatus, getDailyRangeStatus, updateDailyStatus } from "@/db/dailyAction";
import logger from "@/lib/logger/Logger";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import dayjs from "dayjs";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import DailySummary from "@/components/DailyStatus/DailySummary";
import WorkoutEditor, { type WorkoutItemData } from "@/components/DailyStatus/WorkoutEditor";
import Content from "@/components/Content";
import { actionResult, type ActionFailure, type ActionResult } from "@/lib/server/actionResult";
import { parseDateOnly } from "@/lib/server/validation";
import DailyLoading from "@/app/daily/loading";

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

const dateHeading = new Intl.DateTimeFormat("zh-CN", { dateStyle: "long", timeZone: "UTC" });

function todayKey() {
  return dayjs().format("YYYY-MM-DD");
}

function subscribeToLocalDate() {
  return () => {};
}

type ReadState<T> = { resource: string; revision: number; data?: T; error?: ActionFailure };

function settleRead<T>(
  previous: ReadState<T> | undefined,
  resource: string,
  revision: number,
  result: ActionResult<T>
): ReadState<T> {
  if (result.status === "success") return { resource, revision, data: result.data };
  return {
    resource,
    revision,
    error: result,
    data:
      result.status === "temporary_failure" && previous?.resource === resource
        ? previous.data
        : undefined,
  };
}

async function readDailyStatus(date: string): Promise<ActionResult<DailyData | null>> {
  try {
    return await getDailyStatus(date);
  } catch (error) {
    logger.error("获取训练数据失败", error);
    return actionResult.failure("temporary_failure", "暂时无法读取当天记录");
  }
}

function Daily() {
  const searchParams = useSearchParams();
  const localToday = useSyncExternalStore(subscribeToLocalDate, todayKey, () => "");
  const date = parseDateOnly(searchParams.get("date"));
  const selectedDateKey = date ? dateKey(date) : localToday;
  return selectedDateKey ? <DailyTraining selectedDateKey={selectedDateKey} /> : <DailyLoading />;
}

function DailyTraining({ selectedDateKey }: { selectedDateKey: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedDate = new Date(`${selectedDateKey}T00:00:00Z`);
  const weekStart = getStartOfWeek(selectedDate);
  const weekStartKey = dateKey(weekStart);
  const weekEndKey = dateKey(offsetDate(weekStart, 6));
  const [dayRevision, setDayRevision] = useState(0);
  const [weekRevision, setWeekRevision] = useState(0);
  const [daily, setDaily] = useState<ReadState<DailyData | null>>();
  const [weekly, setWeekly] = useState<ReadState<DailyData[]>>();
  const [editorDate, setEditorDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveChecks, setSaveChecks] = useState<Record<string, ActionResult<DailyData | null>>>({});
  const [retryingSaveCheck, setRetryingSaveCheck] = useState(false);
  const savingRef = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const pageTitle = useRef<HTMLHeadingElement>(null);
  const saveCheck = editorDate ? saveChecks[editorDate] : undefined;
  const saveCheckError = saveCheck && saveCheck.status !== "success" ? saveCheck : undefined;
  const currentDaily = daily?.resource === selectedDateKey ? daily : undefined;
  const currentWeekly = weekly?.resource === weekStartKey ? weekly : undefined;
  const readingDay = currentDaily?.revision !== dayRevision;
  const readingWeek = currentWeekly?.revision !== weekRevision;
  const dailyError = currentDaily?.error;
  const weeklyError = currentWeekly?.error;
  const requiresLogin =
    dailyError?.status === "unauthenticated" || weeklyError?.status === "unauthenticated";

  useEffect(() => {
    let active = true;
    readDailyStatus(selectedDateKey).then((result) => {
      if (!active) return;
      setDaily((previous) => settleRead(previous, selectedDateKey, dayRevision, result));
    });
    return () => {
      active = false;
    };
  }, [dayRevision, selectedDateKey]);

  useEffect(() => {
    let active = true;
    getDailyRangeStatus(weekStartKey, weekEndKey)
      .then((result) => {
        if (!active) return;
        setWeekly((previous) => settleRead(previous, weekStartKey, weekRevision, result));
      })
      .catch((error) => {
        logger.error("获取周训练数据失败", error);
        if (active) {
          setWeekly((previous) =>
            settleRead(
              previous,
              weekStartKey,
              weekRevision,
              actionResult.failure("temporary_failure", "暂时无法读取本周记录")
            )
          );
        }
      });
    return () => {
      active = false;
    };
  }, [weekStartKey, weekEndKey, weekRevision]);

  function selectDate(key: string) {
    const query = new URLSearchParams(searchParams.toString());
    query.set("date", key);
    router.replace(`${pathname}?${query}`, { scroll: false });
  }

  async function verifySave(date: string) {
    const result = await readDailyStatus(date);
    setSaveChecks((previous) => ({ ...previous, [date]: result }));
    if (result.status !== "temporary_failure") {
      setDaily((current) =>
        current?.resource === date && current.revision === dayRevision
          ? settleRead(current, date, dayRevision, result)
          : current
      );
    }
    if (result.status === "success") setWeekRevision((revision) => revision + 1);
  }

  async function retrySaveVerification() {
    if (!editorDate || savingRef.current || saveCheckError?.status !== "temporary_failure") return;
    savingRef.current = true;
    setRetryingSaveCheck(true);
    try {
      await verifySave(editorDate);
    } finally {
      savingRef.current = false;
      setRetryingSaveCheck(false);
    }
  }

  const handleSubmit = async (data: WorkoutItemData) => {
    if (!editorDate || savingRef.current || saveCheckError) return;
    savingRef.current = true;
    setLoading(true);
    setSaveError("");
    if (saveCheck) {
      setSaveChecks((previous) => {
        const current = { ...previous };
        delete current[editorDate];
        return current;
      });
    }
    try {
      const result = await updateDailyStatus({
        date: editorDate,
        workouts: [
          {
            name: data.workoutItemName,
            sets: Array.from({ length: data.sets }, () => ({
              reps: data.workoutType === "cardio" ? null : data.reps,
              duration: data.duration_minutes,
              calories: data.calories_burned,
              weight: data.weight_kg,
            })),
          },
        ],
      });
      if (result.status !== "success") {
        setSaveError(result.message);
        return;
      }
      setEditorDate(null);
      setDayRevision((revision) => revision + 1);
      setWeekRevision((revision) => revision + 1);
      toast.success("训练数据已保存");
    } catch (error) {
      logger.error("保存训练数据失败", error);
      await verifySave(editorDate);
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <Content>
      <main className="flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 ref={pageTitle} tabIndex={-1} className="text-xl font-semibold">
            每日训练
          </h1>
          <Button
            ref={addButton}
            variant="primary"
            disabled={readingDay || Boolean(dailyError) || requiresLogin}
            focusableWhenDisabled={readingDay && currentDaily?.data !== undefined}
            onClick={() => {
              setSaveError("");
              setEditorDate(selectedDateKey);
            }}
          >
            添加新训练
          </Button>
        </header>
        <WeeklyView
          loading={readingWeek && !requiresLogin}
          weeklyStatus={requiresLogin ? undefined : currentWeekly?.data}
          selectedDate={selectedDate}
          onSelectDate={selectDate}
          onToday={() => selectDate(todayKey())}
          feedback={
            !requiresLogin && weeklyError ? (
              <div className="flex flex-col gap-2">
                <p role="alert" className="text-destructive">
                  {weeklyError.message}
                </p>
                {weeklyError.status === "temporary_failure" ? (
                  <Button
                    className="self-start"
                    loading={readingWeek}
                    onClick={() => setWeekRevision((revision) => revision + 1)}
                  >
                    重试读取本周记录
                  </Button>
                ) : null}
              </div>
            ) : null
          }
        />
        {requiresLogin ? (
          <div className="flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
            <p role="alert">请使用用户中心登录</p>
            <Link
              href="/login"
              className={buttonVariants({ variant: "primary", className: "self-start" })}
            >
              前往登录
            </Link>
          </div>
        ) : (
          <section aria-labelledby="daily-training-date" className="flex flex-col gap-2">
            <h2 id="daily-training-date" className="text-base font-semibold">
              {dateHeading.format(selectedDate)}训练
            </h2>
            {dailyError ? (
              <div className="flex flex-col gap-2">
                <p role="alert" className="text-destructive">
                  {dailyError.message}
                </p>
                {dailyError.status === "temporary_failure" ? (
                  <Button
                    className="self-start"
                    loading={readingDay}
                    onClick={() => setDayRevision((revision) => revision + 1)}
                  >
                    重试
                  </Button>
                ) : null}
              </div>
            ) : null}
            {currentDaily?.data !== undefined || (readingDay && !dailyError) ? (
              <div aria-busy={readingDay || undefined}>
                <DailySummary
                  dailyData={currentDaily?.data}
                  loading={readingDay && currentDaily?.data === undefined}
                />
              </div>
            ) : null}
          </section>
        )}
        <WorkoutEditor
          visible={Boolean(editorDate)}
          date={editorDate ?? selectedDateKey}
          error={saveError}
          onSubmit={handleSubmit}
          onClose={() => {
            if (!savingRef.current) setEditorDate(null);
          }}
          loading={loading}
          returnFocus={() =>
            addButton.current && !addButton.current.disabled ? addButton.current : pageTitle.current
          }
          closeDisabled={retryingSaveCheck}
          submitDisabled={Boolean(saveCheckError)}
          verificationFeedback={
            saveCheckError ? (
              <div className="space-y-2">
                <p role="alert" className="text-sm text-destructive">
                  保存结果未知。{saveCheckError.message}
                </p>
                {saveCheckError.status === "temporary_failure" ? (
                  <Button type="button" loading={retryingSaveCheck} onClick={retrySaveVerification}>
                    重试读取当天记录
                  </Button>
                ) : null}
                {saveCheckError.status === "unauthenticated" ? (
                  <Link
                    href={`/login?returnTo=${encodeURIComponent(`/daily?date=${editorDate}`)}`}
                    className={buttonVariants()}
                  >
                    前往登录
                  </Link>
                ) : null}
              </div>
            ) : saveCheck?.status === "success" ? (
              <div className="space-y-2">
                <p role="status" className="text-sm">
                  保存结果未知。已重新读取当天记录，请核对后再提交。
                </p>
                <div className="max-h-40 overflow-auto">
                  <DailySummary dailyData={saveCheck.data} loading={false} />
                </div>
              </div>
            ) : null
          }
        />
      </main>
    </Content>
  );
}

export default Daily;
