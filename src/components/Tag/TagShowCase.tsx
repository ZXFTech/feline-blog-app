import { ProgressBar } from "@/components/ui/progress-bar";
import type { CountedTag } from "@/app/tag/page";

interface Props {
  tags: CountedTag[];
  max: number;
  filtered?: boolean;
}

export default function TagShowCase({ tags, max, filtered = false }: Props) {
  if (!tags.length) {
    return (
      <p role="status" className="p-[var(--spacing-panel-inset-default)]">
        {filtered ? "没有匹配的标签" : "暂无标签"}
      </p>
    );
  }

  return (
    <ul
      aria-label="标签使用次数"
      className="m-0 flex min-w-0 list-none flex-col gap-1 p-[var(--spacing-panel-inset-comfortable)]"
    >
      {tags.map((tag) => (
        <li key={tag.id} className="min-w-0 p-0">
          <span className="sr-only">
            {tag.content}，使用 {tag.count} 次
          </span>
          <div aria-hidden="true">
            <ProgressBar
              max={Math.max(1, max)}
              progressBarColor={tag.color}
              titleColor={tag.color}
              value={tag.count}
              title={tag.content}
              className="min-w-0 [overflow-wrap:anywhere] [&_span]:whitespace-normal"
              showLabel="num"
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
