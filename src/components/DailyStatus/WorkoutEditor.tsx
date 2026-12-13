"use client";

import { useState, type ReactNode } from "react";
import Modal from "@/components/Modal";
import { InputField } from "@/components/ui/input-field";
import Switch from "@/components/ToggleSwitch";

export interface WorkoutItemData {
  workoutItemName?: string;
  reps?: number;
  sets?: number;
  notes?: string;
  duration_minutes: number;
  calories_burned: number;
  weight_kg?: number;
}

interface AddSessionModalProps {
  visible: boolean;
  date: string;
  error?: string;
  onClose: () => void;
  onSubmit: (data: WorkoutItemData) => void;
  loading?: boolean;
  submitDisabled?: boolean;
  verificationFeedback?: ReactNode;
  activityName?: string;
}

export default function WorkoutEditor({
  visible,
  date,
  error,
  onClose,
  onSubmit,
  loading = false,
  submitDisabled,
  verificationFeedback,
}: AddSessionModalProps) {
  const [formData, setFormData] = useState<Partial<WorkoutItemData>>({});

  const defaultValue = {
    workoutItemName: "全身锻练",
    calories_burned: 300,
    reps: 20,
    sets: 2,
    duration_minutes: 30,
    notes: "状态不错，继续加油！",
    weight_kg: 10,
  };

  const [workoutType, setWorkoutType] = useState(true);

  const handleSubmit = () => {
    onSubmit({
      reps: formData.reps ?? defaultValue.reps,
      sets: formData.sets ?? defaultValue.sets,
      workoutItemName: formData.workoutItemName || defaultValue.workoutItemName,
      notes: formData.notes || defaultValue.notes,
      duration_minutes: formData.duration_minutes ?? defaultValue.duration_minutes,
      calories_burned: formData.calories_burned ?? defaultValue.calories_burned,
      weight_kg: workoutType ? formData.weight_kg : undefined,
    });
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      onOk={handleSubmit}
      okDisabled={submitDisabled}
      okLoading={loading}
      okText="添加训练"
      title={`添加训练记录 · ${date}`}
    >
      <div className="flex flex-col gap-2">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {verificationFeedback}
        <div>
          <label
            htmlFor="workout-item-name"
            className="block text-sm font-medium text-foreground mb-2"
          >
            项目名称
          </label>
          <InputField
            disabled={loading}
            id="workout-item-name"
            onChange={(e) =>
              setFormData({
                ...formData,
                workoutItemName: e.target.value,
              })
            }
            placeholder={defaultValue.workoutItemName}
            className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
        <div>
          <Switch
            disabled={loading}
            checked={workoutType}
            onChange={(checked) => setWorkoutType(checked)}
            label={workoutType ? "力量训练" : "有氧训练"}
          />
        </div>
        <div className="flex gap-3">
          <div className="grow">
            <label
              htmlFor="workout-duration"
              className="block text-sm font-medium text-foreground mb-2"
            >
              时长 (分钟)
            </label>
            <InputField
              id="workout-duration"
              type="number"
              disabled={loading}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  duration_minutes: e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
              placeholder={defaultValue.duration_minutes + ""}
              className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="grow">
            <label
              htmlFor="workout-calories"
              className="block text-sm font-medium text-foreground mb-2"
            >
              消耗 (kcal)
            </label>
            <InputField
              id="workout-calories"
              type="number"
              disabled={loading}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  calories_burned: e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
              placeholder={defaultValue.calories_burned + ""}
              className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {workoutType === true ? (
          <div className="flex gap-3">
            <div className="grow">
              <label
                htmlFor="workout-reps"
                className="block text-sm font-medium text-foreground mb-2"
              >
                次数
              </label>
              <InputField
                id="workout-reps"
                type="number"
                disabled={loading}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    reps: e.target.value === "" ? undefined : Number(e.target.value),
                  })
                }
                placeholder={defaultValue.reps + ""}
              />
            </div>
            <div className="grow">
              <label
                htmlFor="workout-sets"
                className="block text-sm font-medium text-foreground mb-2"
              >
                组数
              </label>
              <InputField
                id="workout-sets"
                type="number"
                disabled={loading}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    sets: e.target.value === "" ? undefined : Number(e.target.value),
                  })
                }
                placeholder={defaultValue.sets + ""}
              />
            </div>
            <div className="grow">
              <label
                htmlFor="workout-weight"
                className="block text-sm font-medium text-foreground mb-2"
              >
                重量 (kg)
              </label>
              <InputField
                id="workout-weight"
                type="number"
                disabled={loading}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    weight_kg: e.target.value === "" ? undefined : Number(e.target.value),
                  })
                }
                placeholder={defaultValue.weight_kg + ""}
              />
            </div>
          </div>
        ) : null}

        <div>
          <label htmlFor="workout-notes" className="block text-sm font-medium text-foreground mb-2">
            备注
          </label>
          <InputField
            id="workout-notes"
            multiline
            disabled={loading}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder={defaultValue.notes}
            rows={3}
            className="w-full px-3 py-2 border border-border rounded-md bg-background text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
          />
        </div>
      </div>
    </Modal>
  );
}
