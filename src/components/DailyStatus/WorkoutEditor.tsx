"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  POSTGRES_INTEGER_MAX,
  WORKOUT_NAME_MAX_LENGTH,
  WORKOUT_SET_COUNT_MAX,
} from "@/lib/daily/workout-input";
import { codePointLength } from "@/lib/server/validation";

export interface WorkoutItemData {
  workoutType: "strength" | "cardio";
  workoutItemName: string;
  reps: number;
  sets: number;
  duration_minutes: number;
  calories_burned: number;
  weight_kg?: number;
}

interface WorkoutEditorProps {
  visible: boolean;
  date: string;
  error?: string;
  onClose: () => void;
  onSubmit: (data: WorkoutItemData) => void;
  loading?: boolean;
  closeDisabled?: boolean;
  submitDisabled?: boolean;
  verificationFeedback?: ReactNode;
  returnFocus?: () => HTMLElement | null;
}

type NumberField = "duration_minutes" | "calories_burned" | "reps" | "sets" | "weight_kg";
type InputName = "workoutItemName" | NumberField;
type Errors = Partial<Record<InputName, string>>;

interface NumberFieldRules {
  label: string;
  initial?: number;
  min?: number;
  max?: number;
  optional?: boolean;
  step?: "any";
}

const numberFields: Record<NumberField, NumberFieldRules> = {
  duration_minutes: { label: "时长 (分钟)", initial: 30, max: POSTGRES_INTEGER_MAX },
  calories_burned: { label: "消耗 (kcal)", initial: 300, max: POSTGRES_INTEGER_MAX },
  reps: { label: "每组次数", initial: 20, max: POSTGRES_INTEGER_MAX },
  sets: { label: "组数", initial: 2, min: 1, max: WORKOUT_SET_COUNT_MAX },
  weight_kg: { label: "重量 (kg，可选)", step: "any", optional: true },
};

const workoutTypes = [
  { value: "strength", label: "力量训练" },
  { value: "cardio", label: "有氧训练" },
] as const;

type WorkoutFormProps = Pick<
  WorkoutEditorProps,
  "error" | "onSubmit" | "loading" | "submitDisabled" | "verificationFeedback"
> & {
  closeDisabled: boolean;
  nameInput: RefObject<HTMLInputElement | null>;
};

function WorkoutForm({
  error,
  onSubmit,
  loading,
  closeDisabled,
  submitDisabled,
  verificationFeedback,
  nameInput,
}: WorkoutFormProps) {
  const formId = useId();
  const [workoutType, setWorkoutType] = useState<WorkoutItemData["workoutType"]>("strength");
  const [errors, setErrors] = useState<Errors>({});
  const cardio = workoutType === "cardio";

  function clearFieldError(name: InputName) {
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (closeDisabled || submitDisabled) return;

    const form = event.currentTarget;
    const nextErrors: Errors = {};
    const workoutItemName = nameInput.current?.value.trim() ?? "";

    if (!workoutItemName) nextErrors.workoutItemName = "请输入项目名称";
    else if (codePointLength(workoutItemName) > WORKOUT_NAME_MAX_LENGTH) {
      nextErrors.workoutItemName = `项目名称最多 ${WORKOUT_NAME_MAX_LENGTH} 个字符`;
    }

    function readNumber(name: NumberField) {
      const input = form.elements.namedItem(name);
      if (!(input instanceof HTMLInputElement)) return undefined;
      const { badInput, rangeOverflow, rangeUnderflow, stepMismatch, valueMissing } =
        input.validity;

      if (badInput) nextErrors[name] = "请输入有效数字";
      else if (valueMissing) nextErrors[name] = "请输入数值";
      else if (rangeUnderflow) nextErrors[name] = `请输入不小于 ${input.min} 的数值`;
      else if (rangeOverflow) nextErrors[name] = `请输入不大于 ${input.max} 的数值`;
      else if (stepMismatch) nextErrors[name] = "请输入整数";

      return input.value ? input.valueAsNumber : undefined;
    }

    const duration = readNumber("duration_minutes");
    const calories = readNumber("calories_burned");
    const reps = cardio ? 0 : readNumber("reps");
    const sets = cardio ? 1 : readNumber("sets");
    const weight = cardio ? undefined : readNumber("weight_kg");

    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      const input = form.elements.namedItem(firstError);
      if (input instanceof HTMLInputElement) input.focus();
      return;
    }
    if (
      duration === undefined ||
      calories === undefined ||
      reps === undefined ||
      sets === undefined
    ) {
      return;
    }

    onSubmit({
      workoutType,
      workoutItemName,
      duration_minutes: duration,
      calories_burned: calories,
      reps,
      sets,
      weight_kg: weight,
    });
  }

  function numberField(name: NumberField, labelOverride?: string) {
    const { label, initial, min = 0, max, optional, step = 1 } = numberFields[name];
    const id = `${formId}-${name}`;
    const fieldError = errors[name];

    return (
      <Field className="min-w-0 gap-1.5" data-invalid={Boolean(fieldError)}>
        <FieldLabel htmlFor={id}>{labelOverride ?? label}</FieldLabel>
        <Input
          id={id}
          name={name}
          type="number"
          min={min}
          max={max}
          step={step}
          required={!optional}
          defaultValue={initial}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={fieldError ? `${id}-error` : undefined}
          onChange={() => clearFieldError(name)}
        />
        <FieldError id={`${id}-error`}>{fieldError}</FieldError>
      </Field>
    );
  }

  const nameId = `${formId}-name`;

  return (
    <form className="flex min-w-0 flex-col gap-3" noValidate onSubmit={handleSubmit}>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {verificationFeedback}
      <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0" disabled={closeDisabled}>
        <Field className="gap-1.5" data-invalid={Boolean(errors.workoutItemName)}>
          <FieldLabel htmlFor={nameId}>项目名称</FieldLabel>
          <Input
            ref={nameInput}
            id={nameId}
            name="workoutItemName"
            required
            defaultValue="全身锻炼"
            aria-invalid={errors.workoutItemName ? true : undefined}
            aria-describedby={errors.workoutItemName ? `${nameId}-error` : undefined}
            onChange={() => clearFieldError("workoutItemName")}
          />
          <FieldError id={`${nameId}-error`}>{errors.workoutItemName}</FieldError>
        </Field>

        <FieldSet className="gap-0">
          <FieldLegend variant="label" className="mb-1.5">
            训练类型
          </FieldLegend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {workoutTypes.map(({ value, label }) => (
              <label key={value} className="inline-flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="workoutType"
                  value={value}
                  checked={workoutType === value}
                  onChange={() => setWorkoutType(value)}
                  className="size-4 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
                {label}
              </label>
            ))}
          </div>
        </FieldSet>

        <div className="grid gap-3 min-[24rem]:grid-cols-2">
          {numberField("duration_minutes", cardio ? "时长 (分钟)" : "每组时长 (分钟)")}
          {numberField("calories_burned", cardio ? "消耗 (kcal)" : "每组消耗 (kcal)")}
        </div>

        <fieldset hidden={cardio} disabled={cardio} className="m-0 min-w-0 border-0 p-0">
          <div className="grid gap-3 min-[24rem]:grid-cols-2 sm:grid-cols-3">
            {numberField("reps")}
            {numberField("sets")}
            {numberField("weight_kg")}
          </div>
        </fieldset>
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2">
        <Button render={<DialogClose />} type="button" disabled={closeDisabled}>
          取消
        </Button>
        <Button
          type="submit"
          variant="primary"
          loading={loading}
          disabled={submitDisabled || closeDisabled}
        >
          添加训练
        </Button>
      </div>
    </form>
  );
}

export default function WorkoutEditor({
  visible,
  date,
  onClose,
  loading = false,
  closeDisabled = false,
  returnFocus,
  ...formProps
}: WorkoutEditorProps) {
  const nameInput = useRef<HTMLInputElement>(null);
  const busy = loading || closeDisabled;

  return (
    <Dialog
      open={visible}
      onOpenChange={(open, event) => {
        if (open) return;
        if (busy) event.cancel();
        else onClose();
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto"
        initialFocus={nameInput}
        finalFocus={returnFocus}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <DialogTitle className="text-lg font-semibold">添加训练记录 · {date}</DialogTitle>
          <Button
            type="button"
            size="icon"
            render={<DialogClose />}
            aria-label="关闭"
            disabled={busy}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        {visible ? (
          <WorkoutForm
            key={date}
            nameInput={nameInput}
            loading={loading}
            closeDisabled={busy}
            {...formProps}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
