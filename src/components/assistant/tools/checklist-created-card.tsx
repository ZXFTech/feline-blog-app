import { Check, LoaderCircle, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { z } from "zod";
import { Button, buttonVariants } from "@/components/assistant-ui/ui/button";

const createdChecklistSchema = z.object({
  status: z.literal("success"),
  checklist: z.object({
    id: z.string().min(1),
    title: z.string(),
    scheduledDate: z.string(),
    items: z.array(z.string()),
  }),
});

const failedChecklistSchema = z.object({
  status: z.string(),
  message: z.string(),
});

export function createdChecklistFromOutput(output: unknown) {
  const result = createdChecklistSchema.safeParse(output);
  return result.success ? result.data.checklist : null;
}

export function ChecklistCreatedCard({
  state,
  output,
  demo = false,
}: {
  state: string;
  output?: unknown;
  demo?: boolean;
}) {
  if (state === "output-error" || state === "output-denied") {
    return (
      <section role="alert" className="w-full rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert className="size-4" aria-hidden /> 创建清单失败
        </p>
        <p className="mt-1">请先检查清单，再补充信息或重试。</p>
      </section>
    );
  }

  if (state !== "output-available") {
    return (
      <section role="status" className="w-full rounded-xl border border-border bg-muted p-4 text-sm text-muted-foreground">
        <p className="flex items-center gap-2">
          <LoaderCircle className="size-4 animate-spin" aria-hidden /> 正在创建清单…
        </p>
      </section>
    );
  }

  const checklist = createdChecklistFromOutput(output);
  if (!checklist) {
    const failure = failedChecklistSchema.safeParse(output);
    return (
      <section role="alert" className="w-full rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        <p className="flex items-center gap-2 font-semibold">
          <TriangleAlert className="size-4" aria-hidden /> 创建清单失败
        </p>
        <p className="mt-1">
          {failure.success ? failure.data.message : "结果未确认，请先检查清单再重试。"}
        </p>
      </section>
    );
  }

  return (
    <section className="flex w-full flex-col gap-3 rounded-xl border border-border bg-card p-4 text-sm text-card-foreground" aria-label="清单已创建">
      <p className="flex items-center gap-2 font-semibold text-emerald-700">
        <Check className="size-4" aria-hidden /> 清单已创建
      </p>
      <p className="text-base font-semibold wrap-break-word">{checklist.title}</p>
      <div>
        <p className="text-muted-foreground">{checklist.items.length} 个清单项：</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {checklist.items.map((item, index) => (
            <li key={`${index}-${item}`} className="wrap-break-word">{item}</li>
          ))}
        </ul>
      </div>
      {demo ? (
        <Button type="button" size="sm" disabled className="self-start">查看清单（演示）</Button>
      ) : (
        <Link href={`/checklists/${encodeURIComponent(checklist.id)}`} className={buttonVariants({ size: "sm", className: "self-start" })}>
          查看清单
        </Link>
      )}
    </section>
  );
}
