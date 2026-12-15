"use client";

import {
  type ChangeEventHandler,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import dynamic from "next/dynamic";
import { Dialog } from "@/components/ui/dialog";
import { NeuSurface } from "@/components/ui/neu-surface";
import { Button, buttonVariants } from "@/components/ui/button";
import { BlogMarkdown } from "@/components/Blog/BlogMarkdown";
import type { MarkdownRichTextEditorProps } from "@/components/MarkdownEditor/rich-text";
import { InputField } from "@/components/ui/input-field";
import { Label } from "@/components/ui/label";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import TagEditor, { type TagData } from "@/components/TagEditor";
import { BLOG_DRAFTS_PATH } from "@/lib/blog/management-paths";
import { cn } from "@/lib/utils";

function UnavailableRichTextEditor({ onError }: MarkdownRichTextEditorProps) {
  useEffect(() => {
    onError("暂时无法打开富文本编辑器，已切换到源码。");
  }, [onError]);
  return null;
}

const MarkdownRichTextEditor = dynamic<MarkdownRichTextEditorProps>(
  () =>
    import("@/components/MarkdownEditor/rich-text").then(
      ({ MarkdownRichTextEditor }) => MarkdownRichTextEditor,
      () => UnavailableRichTextEditor
    ),
  {
    ssr: false,
    loading: () => (
      <div aria-busy="true" className="flex flex-col gap-panel-gap-default p-panel-inset-default">
        <LoadingStatus>正在准备富文本编辑器</LoadingStatus>
        <Skeleton className="h-7 w-44 max-w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    ),
  }
);

interface Props {
  pageTitle?: string;
  handleSubmit: () => void;
  loading?: boolean;
  submitPending?: boolean;
  blog: { title: string; content: string; tags?: TagData[] };
  bodyResetKey?: number;
  onTitleChange: ChangeEventHandler<HTMLInputElement>;
  onContentChange: (markdown: string) => void;
  onTagChange: (tags: TagData[]) => void;
  onCompositionChange?: (composing: boolean) => void;
  onExit?: MouseEventHandler<HTMLAnchorElement>;
  optionTags?: TagData[];
  tagEditorTriggerRef?: Ref<HTMLButtonElement>;
  tagOptionsNotice?: ReactNode;
  status?: ReactNode;
  children?: ReactNode;
  composing?: boolean;
  dialogOpen?: boolean;
  titleError?: string;
}

// Presentation only. Production actions and Album's memory adapter live outside.
export default function MarkdownEditor({
  pageTitle,
  handleSubmit,
  blog,
  bodyResetKey = 0,
  onTitleChange,
  onContentChange,
  onTagChange,
  onCompositionChange,
  onExit,
  optionTags = [],
  tagEditorTriggerRef,
  tagOptionsNotice,
  loading = false,
  submitPending = loading,
  status,
  children,
  composing = false,
  dialogOpen = false,
  titleError,
}: Props) {
  const [preview, setPreview] = useState(false);
  const [bodyMode, setBodyMode] = useState<"rich" | "source">("rich");
  const [richTextError, setRichTextError] = useState<{ message: string; key: number } | null>(null);
  const instanceId = useId();
  const titleId = `${instanceId}-title`;
  const contentId = `${instanceId}-content`;
  const bodyEditorId = `${instanceId}-body-editor`;
  const tagsHeadingId = `${instanceId}-tags`;
  const [fullScreen, setFullScreen] = useState(false);
  const [wide, setWide] = useState(true);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const sourceInput = useRef<HTMLTextAreaElement>(null);
  const richInput = useRef<HTMLDivElement>(null);
  const restoreSourceFocus = useRef(false);
  const previewPane = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef({ source: 0, rich: 0, preview: 0 });
  useLayoutEffect(() => {
    if (!frame) return;
    const observer = new ResizeObserver((entries) => setWide(entries[0].contentRect.width >= 768));
    observer.observe(frame);
    return () => observer.disconnect();
  }, [frame]);
  useLayoutEffect(() => {
    const input = bodyMode === "source" ? sourceInput.current : richInput.current;
    if (input) input.scrollTop = scrollPositions.current[bodyMode];
    if (previewPane.current) previewPane.current.scrollTop = scrollPositions.current.preview;
    if (bodyMode === "source" && restoreSourceFocus.current && (wide || !preview)) {
      restoreSourceFocus.current = false;
      sourceInput.current?.focus({ preventScroll: true });
    }
  }, [bodyMode, bodyResetKey, preview, wide, fullScreen]);

  function fallBackToSource(message: string) {
    const input = richInput.current;
    if (input?.contains(input.ownerDocument.activeElement)) {
      restoreSourceFocus.current = true;
      if (composing) onCompositionChange?.(false);
    }
    setRichTextError({ message, key: bodyResetKey });
    setBodyMode("source");
  }

  return (
    <div ref={setHost} className="blog-editor-host min-w-0 p-0">
      <Dialog
        open={fullScreen}
        onOpenChange={(open, event) => {
          // A nested Radix dialog can close synchronously before this listener runs.
          // Its consumed native event must not also dismiss the fullscreen editor.
          if (dialogOpen || (event.reason === "escape-key" && event.event.defaultPrevented))
            event.cancel();
          else setFullScreen(open);
        }}
        modal={!dialogOpen}
        disablePointerDismissal
      >
        {host ? (
          <DialogPrimitive.Portal container={host} keepMounted>
            <DialogPrimitive.Popup
              ref={setFrame}
              hidden={false}
              role={fullScreen ? "dialog" : "region"}
              aria-label="文章编辑器"
              initialFocus={fullscreenButton}
              finalFocus={fullscreenButton}
              className={cn(
                "blog-editor-frame flex min-w-0 flex-col p-panel-inset-default",
                fullScreen && "blog-editor-fullscreen"
              )}
              data-fullscreen={fullScreen}
            >
              <div className="-mx-panel-inset-default -mt-panel-inset-default flex min-h-0 min-w-0 flex-1 flex-col gap-panel-gap-default overflow-auto p-panel-inset-default">
                <header className="flex shrink-0 flex-wrap items-center justify-between gap-panel-gap-default p-0">
                  {pageTitle ? <h1 className="text-xl font-semibold">{pageTitle}</h1> : null}
                  <div className="ml-auto flex flex-wrap items-center gap-panel-gap-default p-0">
                    <Button
                      ref={fullscreenButton}
                      aria-pressed={fullScreen}
                      onClick={() => setFullScreen((value) => !value)}
                    >
                      {fullScreen ? "退出全屏" : "全屏"}
                    </Button>
                    <Button aria-pressed={preview} onClick={() => setPreview((value) => !value)}>
                      {preview ? (wide ? "关闭预览" : "编辑") : "预览"}
                    </Button>
                  </div>
                </header>
                <div
                  className="flex shrink-0 flex-col gap-panel-gap-compact p-0"
                  onCompositionStart={() => onCompositionChange?.(true)}
                  onCompositionEnd={() => onCompositionChange?.(false)}
                >
                  <Label htmlFor={titleId}>文章标题</Label>
                  <InputField
                    id={titleId}
                    disabled={loading}
                    className="text-xl font-semibold"
                    placeholder="无标题"
                    value={blog.title}
                    aria-invalid={Boolean(titleError) || undefined}
                    aria-describedby={titleError ? `${titleId}-error` : undefined}
                    onChange={onTitleChange}
                  />
                  {titleError ? (
                    <p id={`${titleId}-error`} role="alert" className="text-sm text-destructive">
                      {titleError}
                    </p>
                  ) : null}
                </div>
                <fieldset
                  className="min-w-0 shrink-0 border-0 p-0"
                  aria-labelledby={tagsHeadingId}
                  disabled={loading}
                  inert={loading}
                  onCompositionStart={() => onCompositionChange?.(true)}
                  onCompositionEnd={() => onCompositionChange?.(false)}
                >
                  <TagEditor
                    heading={<span id={tagsHeadingId}>文章标签</span>}
                    triggerRef={tagEditorTriggerRef}
                    foraiControls
                    setValue={onTagChange}
                    value={(blog.tags ?? []).map((tag) => ({ ...tag }))}
                    options={optionTags}
                  />
                  {tagOptionsNotice}
                </fieldset>
                <div className="blog-editor-panes min-w-0 p-0" data-preview={preview}>
                  <div
                    className="blog-editor-input flex min-h-0 min-w-0 flex-col gap-panel-gap-compact p-panel-inset-default"
                    inert={!wide && preview}
                    aria-hidden={(!wide && preview) || undefined}
                    onCompositionStart={() => onCompositionChange?.(true)}
                    onCompositionEnd={() => onCompositionChange?.(false)}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-panel-gap-compact">
                      {bodyMode === "source" ? (
                        <Label htmlFor={contentId}>Markdown 正文</Label>
                      ) : (
                        <span className="text-sm font-medium">正文</span>
                      )}
                      <Button
                        size="sm"
                        disabled={loading || composing}
                        aria-controls={bodyEditorId}
                        onClick={() => {
                          setRichTextError(null);
                          setBodyMode((mode) => (mode === "rich" ? "source" : "rich"));
                        }}
                      >
                        {bodyMode === "rich" ? "源码" : "富文本"}
                      </Button>
                    </div>
                    {richTextError?.key === bodyResetKey ? (
                      <p role="alert" className="text-sm text-destructive">
                        {richTextError.message}
                      </p>
                    ) : null}
                    <div id={bodyEditorId} className="flex min-h-0 min-w-0 flex-1 flex-col">
                      {bodyMode === "source" ? (
                        <Textarea
                          key={bodyResetKey}
                          ref={sourceInput}
                          id={contentId}
                          disabled={loading}
                          className="min-h-0 flex-1 resize-none field-sizing-fixed"
                          placeholder="输入 Markdown 内容…"
                          value={blog.content}
                          onChange={(event) => onContentChange(event.target.value)}
                          onScroll={(event) => {
                            scrollPositions.current.source = event.currentTarget.scrollTop;
                          }}
                        />
                      ) : (
                        <div
                          ref={richInput}
                          className="min-h-0 min-w-0 flex-1 overflow-auto"
                          onScroll={(event) => {
                            scrollPositions.current.rich = event.currentTarget.scrollTop;
                          }}
                        >
                          <MarkdownRichTextEditor
                            key={bodyResetKey}
                            markdown={blog.content}
                            editable={!loading}
                            onEdit={onContentChange}
                            onError={fallBackToSource}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  <NeuSurface
                    elevation="inset-sm"
                    ref={previewPane}
                    inert={!preview}
                    aria-hidden={!preview || undefined}
                    onScroll={(event) => {
                      scrollPositions.current.preview = event.currentTarget.scrollTop;
                    }}
                    className="preview-part min-h-0 min-w-0 overflow-auto p-panel-inset-default"
                  >
                    <BlogMarkdown content={blog.content} />
                  </NeuSurface>
                </div>
              </div>
              <footer className="flex min-w-0 shrink-0 flex-col p-0">
                <div className="-mx-panel-inset-default max-h-[30dvh] min-w-0 overflow-auto px-panel-inset-default py-panel-gap-default [overflow-wrap:anywhere]">
                  {status ?? <p role="status">修改后自动保存草稿，提交后公开。</p>}
                </div>
                <div className="flex flex-wrap items-center justify-end gap-panel-gap-default p-0">
                  <a
                    href={BLOG_DRAFTS_PATH}
                    onClick={(event) => {
                      if (loading) event.preventDefault();
                      else onExit?.(event);
                    }}
                    aria-disabled={loading || undefined}
                    className={buttonVariants()}
                    data-slot="button"
                  >
                    退出编辑
                  </a>
                  <Button
                    variant="primary"
                    loading={submitPending}
                    disabled={loading || composing || Boolean(titleError)}
                    focusableWhenDisabled={submitPending && !composing && !titleError}
                    onClick={handleSubmit}
                  >
                    提交
                  </Button>
                </div>
              </footer>
              {children}
            </DialogPrimitive.Popup>
          </DialogPrimitive.Portal>
        ) : (
          <>
            <LoadingStatus>正在准备编辑器</LoadingStatus>
            <div
              aria-busy="true"
              className="flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]"
            >
              {pageTitle ? (
                <h1 className="text-xl font-semibold">{pageTitle}</h1>
              ) : (
                <Skeleton className="h-8 w-28" />
              )}
              <Skeleton className="h-10" />
              <Skeleton className="h-8 max-w-72" />
              <Skeleton className="h-64" />
            </div>
          </>
        )}
      </Dialog>
    </div>
  );
}
