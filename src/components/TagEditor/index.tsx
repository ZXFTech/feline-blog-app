"use client";

import {
  type ChangeEvent,
  type ComponentProps,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Button as ForAIButton } from "@/components/ui/forai/button";
import { Input as ForAIInput } from "@/components/ui/forai/input";
import { NeuSurface } from "@/components/ui/neu-surface";
import Tag from "@/components/Tag";
import { Input } from "@/components/ui/input";
import ColorPanel from "@/components/ColorPanel";
import type { Tag as ITag } from "../../../generated/prisma-postgres/client";
import Icon from "@/components/Icon";
import { cn } from "@/lib/utils";

export type TagData = MakeOptional<ITag, "id" | "createdAt" | "updatedAt" | "userId">;
export type TagsOnTodo = {
  todoId: number;
  tagId: number;
  assignedAt: string;
  assignedBy: string;
  tag: {
    id: number;
    content: string;
    color: string;
    createdAt: string;
    updatedAt: string;
    userId: string;
  };
};

type MakeOptional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

interface Props {
  heading?: ReactNode;
  triggerRef?: Ref<HTMLButtonElement>;
  foraiControls?: boolean;
  value: TagData[];
  options: TagData[];
  setValue: (tagData: TagData[]) => void;
  allowCreate?: boolean;
  defaultOpen?: boolean;
}

const tagLayout =
  "m-0! min-w-0 max-w-full [&_span.whitespace-nowrap]:min-w-0 [&_span.whitespace-nowrap]:wrap-anywhere [&_span.whitespace-nowrap]:whitespace-normal";

function TagEditorButton({
  foraiControls,
  ...props
}: Omit<ComponentProps<typeof ForAIButton>, "size" | "variant" | "className"> & {
  foraiControls: boolean;
}) {
  return foraiControls ? (
    <ForAIButton size="icon" variant="secondary" {...props} />
  ) : (
    <Button size="icon" className="size-9" {...props} />
  );
}

const TagEditor = ({
  heading,
  triggerRef,
  foraiControls = false,
  value = [],
  setValue,
  options = [],
  allowCreate = true,
  defaultOpen = false,
}: Props) => {
  const [visible, setVisible] = useState(defaultOpen);
  const [tagValue, setTagValue] = useState<string>("");
  const [tagColor, setTagColor] = useState<string>("currentColor");
  const [invalidName, setInvalidName] = useState(false);
  const editorId = useId();
  const errorId = useId();
  const [optionTags, setOptionTags] = useState<TagData[]>(options);
  const tagContentInput = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (visible) tagContentInput.current?.focus({ preventScroll: true });
  }, [visible]);

  useEffect(() => {
    setOptionTags(options);
  }, [options]);

  const filteredTags = useMemo(() => {
    if (allowCreate) {
      return optionTags.filter((item) => item.content.includes(tagValue)).slice(0, 20);
    }
    // 不允许新增则显示全部
    return optionTags.filter((item) => item.content.includes(tagValue));
  }, [optionTags, tagValue, allowCreate]);

  const resetState = () => {
    setTagColor("currentColor");
    setTagValue("");
    setInvalidName(false);
  };

  const handleRemoveTag = (targetTag: TagData) => {
    setValue([...value.filter((tag) => tag.content !== targetTag.content)]);
    setOptionTags((prev) => [targetTag].concat(prev));
    resetState();
  };

  const updateTags = () => {
    // 更新 todo 标签
    if (!tagValue.trim()) {
      setInvalidName(true);
      tagContentInput.current?.focus();
      return;
    }

    // 检查是否为已包含
    const searchResult = value.find((tag) => tag.content === tagValue);
    if (searchResult) {
      // 包含则更新
      searchResult.color = tagColor;
    } else {
      // 检查是否为未包含但已创建
      const optionResult = optionTags.find((tag) => tag.content === tagValue);
      if (optionResult) {
        // 是已创建则更新颜色后添加, 并从可选 tag 中移除
        value.push({
          ...optionResult,
          color: tagColor,
        });
        setOptionTags((prev) => prev.filter((item) => item.content !== tagValue));
      } else {
        // 新增 tag, 正常处理
        value.push({
          content: tagValue,
          color: tagColor,
        });
      }
    }
    setValue([...value]);
    resetState();
  };

  const tagNameProps = {
    ref: tagContentInput,
    "aria-label": "标签名称",
    "aria-invalid": invalidName || undefined,
    "aria-describedby": invalidName ? errorId : undefined,
    placeholder: "标签名称",
    style: { color: tagColor },
    value: tagValue,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      setInvalidName(false);
      setTagValue(event.target.value);
    },
  };

  return (
    <div
      className="tag-editor-container flex min-w-0 flex-col gap-panel-gap-default p-0"
      data-forai-tag-controls={foraiControls ? "" : undefined}
    >
      <div className="flex min-w-0 items-center justify-between gap-panel-gap-default p-0 text-sm font-medium">
        {heading}
        <TagEditorButton
          ref={triggerRef}
          foraiControls={foraiControls}
          aria-label={visible ? "收起标签编辑" : "编辑标签"}
          aria-expanded={visible}
          aria-controls={editorId}
          onClick={() => {
            if (visible) {
              resetState();
            }
            setVisible((prev) => !prev);
          }}
        >
          <Icon
            aria-hidden="true"
            icon="add"
            className={cn("transition-transform duration-200 motion-reduce:transition-none", {
              "rotate-45": visible,
            })}
          />
        </TagEditorButton>
      </div>
      {value.length ? (
        <div className="flex min-w-0 flex-wrap items-start gap-panel-gap-default p-0">
          {value.map((tag, index) => (
            <Tag
              key={tag.id + tag.content + index}
              className={tagLayout}
              color={tag.color}
              onClose={() => handleRemoveTag(tag)}
            >
              {tag.content}
            </Tag>
          ))}
        </div>
      ) : null}
      <div
        id={editorId}
        hidden={!visible}
        className="flex min-w-0 flex-col gap-panel-gap-default p-0"
      >
        {visible ? (
          <>
            {allowCreate ? (
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-panel-gap-default p-0">
                {foraiControls ? (
                  <ForAIInput {...tagNameProps} />
                ) : (
                  <Input size="md" {...tagNameProps} />
                )}
                <ColorPanel
                  onColorPicked={setTagColor}
                  colorFilter={{ i: 5, j: 3 }}
                  color={tagColor}
                  foraiControls={foraiControls}
                />
                <TagEditorButton
                  foraiControls={foraiControls}
                  aria-label="确认标签"
                  onClick={updateTags}
                >
                  <Icon icon="check" aria-hidden="true" />
                </TagEditorButton>
                {invalidName ? (
                  <p id={errorId} role="alert" className="col-span-full text-sm text-destructive">
                    请输入标签名称。
                  </p>
                ) : null}
              </div>
            ) : null}
            {filteredTags.length ? (
              <NeuSurface
                elevation="inset"
                className="flex min-w-0 flex-wrap items-start gap-panel-gap-default p-panel-inset-default"
              >
                {filteredTags.map((tag) => (
                  <Tag
                    key={tag.id + tag.content}
                    className={tagLayout}
                    color={tag.color}
                    onSelect={() => {
                      setValue(value.concat(tag));
                      setOptionTags((prev) => prev.filter((item) => item.content !== tag.content));
                      resetState();
                    }}
                  >
                    {tag.content}
                  </Tag>
                ))}
              </NeuSurface>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
};

export default TagEditor;
