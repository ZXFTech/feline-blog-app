"use client";

import type { Dispatch, SetStateAction } from "react";
import { Button } from "@/components/ui/button";
import { NeuSurface } from "@/components/ui/neu-surface";
import { InputField } from "@/components/ui/input-field";
import type { useListSearch } from "@/hooks/use-list-search";
import { PermissionAccess } from "../Auth/PermissionAccess";
import Icon from "../Icon";

const TODO_STATUS_BUTTON_LIST = [
  {
    id: 0,
    label: "全部",
    status: "",
  },
  {
    id: 1,
    label: "未完成",
    status: "false",
  },
  {
    id: 2,
    label: "已完成",
    status: "true",
  },
];

export const TodoOperationBar = ({
  setPanelVisible,
  search,
}: {
  setPanelVisible: Dispatch<SetStateAction<boolean>>;
  search: ReturnType<typeof useListSearch>;
}) => {
  const { params, content, setContent, update } = search;
  const pOrderBy = params.get("orderBy") || "desc";
  const pTodoStatus = params.get("finished") || "";

  const switchTodoStatus = (status: string) => {
    update({ finished: status, content });
  };

  const switchOrderBy = () => {
    update({ orderBy: pOrderBy === "asc" ? "desc" : "asc", content });
  };

  return (
    <div className="flex flex-row flex-wrap items-center justify-between mb-2 sticky right-0 left-0 top-0 z-100 bg-background">
      <div className="flex flex-row gap-2">
        <InputField
          aria-label="搜索待办"
          prefix={<Icon icon="search" aria-hidden="true" />}
          value={content}
          clearable
          onChange={(event) => setContent(event.target.value)}
          onClear={() => {
            setContent("");
            update({ content: "" });
          }}
        />
        <Button
          className="p-1!"
          onClick={switchOrderBy}
          materialIcon={`${
            pOrderBy === "desc" ? "keyboard_double_arrow_up" : "keyboard_double_arrow_down"
          }`}
        >
          <span className="font-medium tracking-wider">
            {pOrderBy === "desc" ? "按时间正序" : "按时间倒序"}
          </span>
        </Button>
      </div>
      <NeuSurface
        elevation="flat"
        className="flex flex-wrap"
        role="group"
        aria-label="待办状态筛选"
      >
        {TODO_STATUS_BUTTON_LIST.map((item) => (
          <Button
            variant={`${pTodoStatus === item.status ? "primary" : "default"}`}
            aria-pressed={pTodoStatus === item.status}
            key={item.id}
            onClick={() => {
              switchTodoStatus(item.status);
            }}
          >
            <span className="font-medium tracking-wider">{item.label}</span>
          </Button>
        ))}
      </NeuSurface>
      <PermissionAccess>
        <NeuSurface elevation="flat">
          <Button onClick={() => setPanelVisible(true)}>新建</Button>
        </NeuSurface>
      </PermissionAccess>
    </div>
  );
};
