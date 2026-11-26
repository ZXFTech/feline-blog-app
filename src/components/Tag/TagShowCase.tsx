import { NeuPanel } from "@/components/ui/neu-panel";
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
      <NeuPanel elevation="flat">
        <p role="status">{filtered ? "没有匹配的标签" : "暂无标签"}</p>
      </NeuPanel>
    );
  }

  return (
    <NeuPanel elevation="inset" density="comfortable">
      <ul aria-label="标签使用次数" className="m-0 flex min-w-0 list-none flex-col gap-1 p-0">
        {tags.map((tag) => (
          <li key={tag.id} className="min-w-0 p-0">
            <ProgressBar
              max={max}
              progressBarColor={tag.color}
              titleColor={tag.color}
              value={tag.count}
              title={tag.content}
              aria-label={tag.content}
              className="min-w-0 [overflow-wrap:anywhere] [&_span]:whitespace-normal"
              showLabel="num"
            />
          </li>
        ))}
      </ul>
    </NeuPanel>
  );
}
