"use client";

// Adapted from Workspace packages/file-editor/src/markdown, worktree based on 4171ee53 (Milkdown 7.24.0).
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CrepeBuilder } from "@milkdown/crepe/builder";
import {
  editorStateOptionsCtx,
  editorViewCtx,
  editorViewOptionsCtx,
  markViewCtx,
  parserCtx,
  remarkCtx,
} from "@milkdown/kit/core";
import { Slice } from "@milkdown/kit/prose/model";
import { Plugin } from "@milkdown/kit/prose/state";
import type { MarkViewConstructor } from "@milkdown/kit/prose/view";
import "@milkdown/kit/prose/view/style/prosemirror.css";
import { addCrepeFormatting } from "./crepe-formatting";
import {
  MarkdownToolbarTooltip,
  type MarkdownRichTextEditorTooltipProps,
} from "./MarkdownToolbarTooltip";
import "./markdown-rich-text-editor.css";

export type MarkdownRichTextEditorProps = {
  markdown: string;
  editable: boolean;
  onEdit: (markdown: string) => void;
  onError: (message: string) => void;
  ariaLabel?: string;
  renderTooltip?: (props: MarkdownRichTextEditorTooltipProps) => ReactNode;
};

type MarkdownNode = { type: string; children?: MarkdownNode[] };

const supportedNodes = new Set([
  "root",
  "paragraph",
  "text",
  "heading",
  "emphasis",
  "strong",
  "delete",
  "link",
  "inlineCode",
  "break",
  "thematicBreak",
  "blockquote",
  "list",
  "listItem",
  "code",
  "table",
  "tableRow",
  "tableCell",
]);
const frontMatter = /^---[\t ]*\n[\s\S]*?^[\t ]*(?:---|\.\.\.)[\t ]*$/m;
const unsupportedMessage = "这篇文章包含富文本无法保留的 Markdown，已切换到源码。";

function supportsMarkdown(editor: CrepeBuilder, markdown: string) {
  const firstLine = markdown.split("\n", 1)[0]?.trimEnd();
  if (firstLine === "---" && frontMatter.test(markdown)) return false;
  const supportsNode = ({ type, children }: MarkdownNode): boolean =>
    supportedNodes.has(type) && (!children || children.every(supportsNode));
  return editor.editor.action((ctx) => supportsNode(ctx.get(remarkCtx).parse(markdown)));
}

export function MarkdownRichTextEditor({
  markdown,
  editable,
  onEdit,
  onError,
  ariaLabel = "Markdown 富文本编辑器",
  renderTooltip,
}: MarkdownRichTextEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const engine = useRef<CrepeBuilder | null>(null);
  const lastMarkdown = useRef("");
  const applyingMarkdown = useRef(false);
  const failed = useRef(false);
  const tooltipId = useId();
  const [tooltipButton, setTooltipButton] = useState<HTMLButtonElement | null>(null);
  const current = useRef({ markdown, editable, onEdit, onError, ariaLabel });

  useLayoutEffect(() => {
    current.current = { markdown, editable, onEdit, onError, ariaLabel };
  }, [markdown, editable, onEdit, onError, ariaLabel]);

  const reject = useCallback((message: string) => {
    if (failed.current) return;
    failed.current = true;
    current.current.onError(message);
  }, []);

  const syncMarkdown = useCallback(
    (editor: CrepeBuilder) => {
      const { markdown, editable, ariaLabel } = current.current;
      const incoming = markdown.replaceAll("\r\n", "\n");
      editor.editor.action((ctx) =>
        ctx.get(editorViewCtx).dom.setAttribute("aria-label", ariaLabel)
      );
      if (editor.readonly === editable) editor.setReadonly(!editable);
      if (incoming === lastMarkdown.current) return;
      try {
        if (!supportsMarkdown(editor, incoming)) return reject(unsupportedMessage);
        // The incoming Markdown is authoritative; the resulting transaction is not an edit.
        lastMarkdown.current = incoming;
        applyingMarkdown.current = true;
        editor.setMarkdown(incoming, { addToHistory: false, origin: "document-session" });
      } catch {
        reject(unsupportedMessage);
      } finally {
        applyingMarkdown.current = false;
      }
    },
    [reject]
  );

  const reportEdit = useCallback(
    (editor: CrepeBuilder) => {
      const { editable, onEdit } = current.current;
      if (engine.current !== editor || !editable || failed.current || applyingMarkdown.current)
        return;
      try {
        const next = editor.getMarkdown();
        if (next === lastMarkdown.current) return;
        const canContinue = supportsMarkdown(editor, next);
        lastMarkdown.current = next;
        // Preserve the final keystroke when newly typed Markdown requires source mode.
        onEdit(next);
        if (!canContinue) reject(unsupportedMessage);
      } catch {
        reject(unsupportedMessage);
      }
    },
    [reject]
  );

  useEffect(() => {
    if (!host.current) return;
    // Give each asynchronous editor creation its own root, including during Strict Mode remounts.
    const mount = document.createElement("div");
    host.current.append(mount);
    let active = true;
    failed.current = false;
    lastMarkdown.current = "";
    const editor = new CrepeBuilder({ root: mount, preserveSource: true });
    const removeFormatting = addCrepeFormatting(editor, mount, setTooltipButton);
    editor.editor.config((ctx) => {
      const inertLink: [string, MarkViewConstructor] = [
        "link",
        () => {
          const dom = document.createElement("span");
          dom.className = "markdown-inert-link";
          return { dom, contentDOM: dom };
        },
      ];
      ctx.update(markViewCtx, (views) => [...views, inertLink]);
      const blockImage = new Plugin({
        // Do not mount an image if an editing transaction would introduce one.
        filterTransaction(transaction) {
          if (!transaction.docChanged) return true;
          let image = false;
          transaction.doc.descendants((node) => {
            if (node.type.name === "image") image = true;
            return !image;
          });
          return !image;
        },
      });
      ctx.update(editorStateOptionsCtx, (previous) => (options) => {
        const state = previous(options);
        return { ...state, plugins: [...(state.plugins ?? []), blockImage] };
      });
      ctx.update(editorViewOptionsCtx, (previous) => ({
        ...previous,
        attributes: {
          class: "blog-markdown markdown-preview",
          role: "textbox",
          "aria-label": current.current.ariaLabel,
          "aria-multiline": "true",
          spellcheck: "false",
        },
        handleDOMEvents: {
          ...previous.handleDOMEvents,
          paste(view, event) {
            event.preventDefault();
            const text = event.clipboardData?.getData("text/plain").replace(/\r\n?/g, "\n");
            if (!view.editable || !text) return true;
            const { state } = view;
            try {
              const code = state.selection.$from.parent.type.spec.code;
              if (!code && !supportsMarkdown(editor, text)) {
                reject("剪贴板内容需要在源码中粘贴，已切换到源码。");
                return true;
              }
              const transaction = code
                ? state.tr.insertText(text)
                : state.tr.replaceSelection(Slice.maxOpen(ctx.get(parserCtx)(text).content));
              view.dispatch(transaction.scrollIntoView());
            } catch {
              reject("无法粘贴剪贴板内容，已切换到源码。");
            }
            return true;
          },
          drop(_view, event) {
            event.preventDefault();
            return true;
          },
        },
      }));
    });
    editor.on((listener) =>
      listener.stateUpdated((_ctx, state, previousState) => {
        // Compare editor states so a first edit can clear a document loaded without undo history.
        if (!state.doc.eq(previousState.doc)) reportEdit(editor);
      })
    );
    editor.setReadonly(true);
    const ready = editor
      .create()
      .then(() => {
        if (!active) return;
        engine.current = editor;
        syncMarkdown(editor);
      })
      .catch(() => {
        if (active) reject("无法打开富文本编辑器，已切换到源码。");
      });
    return () => {
      active = false;
      if (engine.current === editor) engine.current = null;
      removeFormatting();
      mount.remove();
      void ready.then(() => editor.destroy()).catch(() => undefined);
    };
  }, [reject, reportEdit, syncMarkdown]);

  useEffect(() => {
    if (engine.current && !failed.current) syncMarkdown(engine.current);
  }, [markdown, editable, ariaLabel, syncMarkdown]);

  useEffect(() => {
    if (!tooltipButton) return;
    tooltipButton.setAttribute("aria-describedby", tooltipId);
    return () => tooltipButton.removeAttribute("aria-describedby");
  }, [tooltipButton, tooltipId]);

  const label = tooltipButton?.getAttribute("aria-label");
  const tooltip =
    editable && tooltipButton && label
      ? { anchor: tooltipButton, id: tooltipId, label, onDismiss: () => setTooltipButton(null) }
      : null;

  const tooltipContent =
    tooltip && (renderTooltip ? renderTooltip(tooltip) : <MarkdownToolbarTooltip {...tooltip} />);

  return (
    <>
      <div
        ref={host}
        className="markdown-rich-text-editor"
        data-testid="markdown-rich-editor"
        inert={!editable}
      />
      {tooltipContent}
    </>
  );
}
