import { Dumbbell, Flame, Logs, TimerIcon } from "lucide-react";
import NeuTag from "@/components/Tag";
import { NeuSurface } from "@/components/ui/neu-surface";
import type { WorkoutData } from "@/app/daily/page";

interface Props {
  data: WorkoutData;
}

function WorkoutCard({ data }: Props) {
  return (
    <div className="min-w-0 space-y-3 p-[var(--spacing-panel-inset-default)]">
      <NeuTag className="max-w-full [&>span]:whitespace-normal [&>span]:wrap-anywhere">
        {data.name}
      </NeuTag>
      <div className="flex flex-wrap gap-[var(--spacing-panel-gap-default)]">
        {data.sets.map((set, index) => (
          <NeuSurface
            elevation="raised"
            radius="md"
            key={index}
            className="grid max-w-full grid-cols-2 gap-x-3 gap-y-2 p-[var(--spacing-panel-inset-default)]"
          >
            <div className="flex items-center gap-1">
              <TimerIcon aria-hidden="true" className="shrink-0" size={16} />
              <span className="min-w-0 wrap-anywhere">{set.duration} 分钟</span>
            </div>
            <div className="flex items-center gap-1">
              <Flame aria-hidden="true" className="shrink-0" size={16} />
              <span className="min-w-0 wrap-anywhere">{set.calories} 千卡</span>
            </div>
            {set.reps != null && set.reps > 0 ? (
              <div className="flex items-center gap-1">
                <Logs aria-hidden="true" className="shrink-0" size={16} />
                <span className="min-w-0 wrap-anywhere">{set.reps} 次</span>
              </div>
            ) : null}
            {set.weight != null ? (
              <div className="flex items-center gap-1">
                <Dumbbell aria-hidden="true" className="shrink-0" size={16} />
                <span className="min-w-0 wrap-anywhere">{set.weight} kg</span>
              </div>
            ) : null}
          </NeuSurface>
        ))}
      </div>
    </div>
  );
}

export default WorkoutCard;
