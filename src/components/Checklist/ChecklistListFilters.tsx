"use client";

import { Search } from "lucide-react";
import {
  normalizeChecklistSearch,
  useChecklistListSearch,
} from "@/components/Checklist/ChecklistListSearch";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";

export function ChecklistListFilters() {
  const { params, content, setContent, update } = useChecklistListSearch();
  const expiry = params.get("expiry") === "expired" ? "expired" : "active";
  const confirmation = params.get("confirmation") ?? "all";

  return (
    <div className="flex flex-col gap-3" aria-label="清单筛选">
      <label className="relative block">
        <span className="sr-only">搜索清单</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          value={content}
          maxLength={100}
          onChange={(event) => setContent(event.target.value)}
          placeholder="搜索清单或项目"
          className="min-h-11 w-full rounded-lg bg-background py-2 pr-3 pl-10 text-sm shadow-neu-inset-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        />
      </label>
      <ButtonGroup aria-label="截止状态">
        <Button
          size="sm"
          variant={expiry === "active" ? "primary" : "default"}
          onClick={() => update({ expiry: "", q: normalizeChecklistSearch(content) })}
        >
          未过期
        </Button>
        <Button
          size="sm"
          variant={expiry === "expired" ? "primary" : "default"}
          onClick={() => update({ expiry: "expired", q: normalizeChecklistSearch(content) })}
        >
          已过期
        </Button>
      </ButtonGroup>
      <ButtonGroup aria-label="确认状态">
        {[
          ["all", "全部"],
          ["confirmed", "全部确认"],
          ["partial", "部分未确认"],
          ["unconfirmed", "全部未确认"],
        ].map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={confirmation === value ? "primary" : "default"}
            onClick={() =>
              update({
                confirmation: value === "all" ? "" : value,
                q: normalizeChecklistSearch(content),
              })
            }
          >
            {label}
          </Button>
        ))}
      </ButtonGroup>
    </div>
  );
}
