"use client";

import { Search } from "lucide-react";
import {
  normalizeChecklistSearch,
  useChecklistListSearch,
} from "@/components/Checklist/ChecklistListSearch";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { InputField } from "@/components/ui/input-field";
import { codePointLength } from "@/lib/server/validation";

const MAX_SEARCH_CODE_POINTS = 100;

export function ChecklistListFilters() {
  const { params, content, setContent, update } = useChecklistListSearch();
  const expiry = params.get("expiry") === "expired" ? "expired" : "active";
  const confirmation = params.get("confirmation") ?? "all";

  return (
    <div className="flex flex-col gap-3" aria-label="清单筛选">
      <InputField
        aria-label="搜索清单"
        prefix={<Search aria-hidden="true" />}
        placeholder="搜索清单或项目"
        className="min-h-11 w-full"
        value={content}
        clearable
        onChange={(event) => {
          const value = event.target.value;
          const normalized = normalizeChecklistSearch(value);
          setContent(
            codePointLength(normalized) <= MAX_SEARCH_CODE_POINTS
              ? value
              : Array.from(normalized).slice(0, MAX_SEARCH_CODE_POINTS).join("")
          );
        }}
        onClear={() => {
          setContent("");
          update({ q: "" });
        }}
      />
      <ButtonGroup aria-label="截止状态">
        <Button
          size="sm"
          variant={expiry === "active" ? "primary" : "default"}
          aria-pressed={expiry === "active"}
          onClick={() => update({ expiry: "", q: normalizeChecklistSearch(content) })}
        >
          未过期
        </Button>
        <Button
          size="sm"
          variant={expiry === "expired" ? "primary" : "default"}
          aria-pressed={expiry === "expired"}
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
            aria-pressed={confirmation === value}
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

export function ChecklistResetFilters() {
  const { setContent, update } = useChecklistListSearch();

  return (
    <Button
      className="self-start"
      onClick={() => {
        setContent("");
        update({ expiry: "", confirmation: "", q: "" });
      }}
    >
      重置筛选
    </Button>
  );
}
