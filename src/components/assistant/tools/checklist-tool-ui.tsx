"use client";

import { defineToolkit, type ToolCallMessagePartComponent } from "@assistant-ui/react";
import { ChecklistCreatedCard } from "@/components/assistant/tools/checklist-created-card";

function createChecklistToolUI(demo: boolean): ToolCallMessagePartComponent<Record<string, unknown>, unknown> {
  return function ChecklistToolUI({ status, result }) {
    if (status.type === "running") return <ChecklistCreatedCard state="input-available" demo={demo} />;
    if (status.type === "incomplete") return <ChecklistCreatedCard state="output-error" demo={demo} />;
    return <ChecklistCreatedCard state="output-available" output={result} demo={demo} />;
  };
}

// Rendering only: the authenticated server Tool remains the sole executor.
export const assistantToolkit = defineToolkit({
  createChecklistWithItems: {
    type: "backend",
    display: "standalone",
    render: createChecklistToolUI(false),
  },
});

export const assistantDemoToolkit = defineToolkit({
  createChecklistWithItems: {
    type: "backend",
    display: "standalone",
    render: createChecklistToolUI(true),
  },
});
