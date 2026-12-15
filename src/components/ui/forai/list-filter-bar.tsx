"use client";

import type { ReactNode, RefObject } from "react";
import { CircleXIcon, SearchIcon } from "lucide-react";

import { SimpleTooltip } from "@/components/ui/forai/tooltip";
import { Button } from "@/components/ui/forai/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/forai/input";
const filterLabelClassName = "shrink-0 whitespace-nowrap";

export function ListFilterBar({ name, search, fields, actions, anchorRef }: {
  name: string;
  search: ReactNode;
  fields?: ReactNode;
  actions?: ReactNode;
  anchorRef?: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div data-forai-list-controls className="@container/list-filter-bar min-w-0">
      <div
        ref={anchorRef}
        role="group"
        aria-label={name}
        className="flex w-full min-w-0 flex-col gap-3 @min-[48rem]/list-filter-bar:flex-row @min-[48rem]/list-filter-bar:flex-wrap @min-[48rem]/list-filter-bar:items-start @min-[48rem]/list-filter-bar:justify-end"
      >
        {search}
        {fields}
        {actions && <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 self-end @min-[48rem]/list-filter-bar:self-start">{actions}</div>}
      </div>
    </div>
  );
}

export function ListFilterSearch({ id, label, name, placeholder, value, onChange, onSubmit, inputRef, disabled, queryLabel = "查询" }: {
  id: string;
  label: string;
  name?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  inputRef?: RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  queryLabel?: string;
}) {
  return (
    <form
      aria-label={name ?? label}
      onSubmit={event => { event.preventDefault(); if (!disabled) onSubmit(); }}
      className="flex w-96 min-w-0 max-w-full items-center gap-2 @min-[48rem]/list-filter-bar:me-auto"
    >
      <Field orientation="horizontal" data-disabled={disabled || undefined} className="min-w-0 flex-1 gap-2">
        <FieldLabel htmlFor={id} className={filterLabelClassName}>{label}</FieldLabel>
        <Input ref={inputRef} id={id} type="search" className="min-w-0" placeholder={placeholder}
          disabled={disabled} value={value} onChange={event => onChange(event.target.value)} />
      </Field>
      <Button type="submit" disabled={disabled} className="shrink-0">
        <SearchIcon data-icon="inline-start" aria-hidden="true" />{queryLabel}
      </Button>
    </form>
  );
}

export function ClearListFiltersButton({ onClear, label = "清空筛选", disabled }: {
  onClear: () => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <SimpleTooltip content={label}>
      <Button variant="outline" size="icon" aria-label={label} onClick={onClear} disabled={disabled}>
        <CircleXIcon aria-hidden="true" />
      </Button>
    </SimpleTooltip>
  );
}
