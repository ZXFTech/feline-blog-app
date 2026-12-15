import type { ReactNode } from "react";
import { NeuPanel } from "@/components/ui/neu-panel";
import { cn } from "@/lib/utils";

interface BlogStatusPanelProps {
  title: string;
  description: string;
  children?: ReactNode;
  busy?: boolean;
  failure?: boolean;
  plain?: boolean;
}

export function BlogStatusPanel({
  title,
  description,
  children,
  busy = false,
  failure = false,
  plain = false,
}: BlogStatusPanelProps) {
  const Wrapper = plain ? "main" : NeuPanel;

  return (
    <Wrapper
      aria-busy={busy}
      className={cn(
        "min-w-0 [overflow-wrap:anywhere]",
        plain && "flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]"
      )}
    >
      <h1 className="text-xl font-semibold">{title}</h1>
      <p role={failure ? "alert" : busy ? "status" : undefined}>{description}</p>
      {children}
    </Wrapper>
  );
}
