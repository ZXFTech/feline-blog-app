import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MarkdownEditor from "@/components/MarkdownEditor";
import type { MarkdownRichTextEditorProps } from "@/components/MarkdownEditor/rich-text";

vi.mock("@/components/MarkdownEditor/rich-text", async () => {
  const { useEffect } = await import("react");
  return {
    MarkdownRichTextEditor({ markdown, editable, onEdit, onError }: MarkdownRichTextEditorProps) {
      useEffect(() => {
        if (markdown.startsWith("![")) onError("此正文需要使用源码编辑。");
      }, [markdown, onError]);
      return (
        <textarea
          aria-label="Markdown 富文本编辑器"
          readOnly={!editable}
          value={markdown}
          onChange={(event) => onEdit(event.target.value)}
        />
      );
    },
  };
});

vi.mock("@/db/tagAction", () => ({
  getOptionTagsById: async () => ({ status: "success", data: [] }),
}));

describe("MarkdownEditor preview", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the page title and field labels visible with submit and exit below the fields", async () => {
    const onContentChange = vi.fn();
    render(
      <MarkdownEditor
        pageTitle="新建文章"
        blog={{ title: "现有标题", content: "现有正文" }}
        handleSubmit={vi.fn()}
        onTitleChange={vi.fn()}
        onContentChange={onContentChange}
        onTagChange={vi.fn()}
      />
    );

    expect(screen.getByRole("heading", { level: 1, name: "新建文章" })).toBeVisible();
    expect(screen.getByLabelText("文章标题")).toHaveValue("现有标题");
    fireEvent.click(screen.getByRole("button", { name: "源码" }));
    expect(screen.getByLabelText("Markdown 正文")).toHaveValue("现有正文");
    expect(screen.getByText("文章标题", { selector: "label" })).not.toHaveClass("sr-only");
    expect(screen.getByText("Markdown 正文", { selector: "label" })).not.toHaveClass("sr-only");
    const submit = screen.getByRole("button", { name: "提交" });
    const footer = submit.closest("footer");
    expect(footer).toContainElement(screen.getByRole("link", { name: "退出编辑" }));
    expect(footer).not.toContainElement(screen.getByRole("button", { name: "预览" }));
    expect(screen.getByLabelText("Markdown 正文").compareDocumentPosition(submit)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    fireEvent.click(screen.getByRole("button", { name: "富文本" }));
    expect(await screen.findByRole("textbox", { name: "Markdown 富文本编辑器" })).toHaveValue(
      "现有正文"
    );
    expect(onContentChange).not.toHaveBeenCalled();
  });

  it("keeps the original Markdown available when rich text cannot represent it", async () => {
    const content = "![原图](https://example.com/image.png)\n\n  原正文  \n";
    const onContentChange = vi.fn();
    render(
      <MarkdownEditor
        blog={{ title: "旧文章", content }}
        handleSubmit={vi.fn()}
        onTitleChange={vi.fn()}
        onContentChange={onContentChange}
        onTagChange={vi.fn()}
      />
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("此正文需要使用源码编辑。");
    expect(screen.getByLabelText("Markdown 正文")).toHaveValue(content);
    expect(onContentChange).not.toHaveBeenCalled();
  });

  // covers: AC-2, AC-4, AC-11. Tag options are the only server boundary here.
  it("renders the supplied content with shared anchors, GFM and exact parsed code", async () => {
    const { container } = render(
      <MarkdownEditor
        blog={{
          title: "预览",
          content:
            "## 相同标题\n\n## 相同标题\n\n```\n  plain  \n\n```\n\n| 表头 |\n| --- |\n| 单元格 |",
        }}
        handleSubmit={() => {}}
        onTitleChange={() => {}}
        onContentChange={() => {}}
        onTagChange={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /预览/ }));
    expect(await screen.findByRole("button", { name: /关闭预览/ })).toBeInTheDocument();
    const preview = container.querySelector(".preview-part .blog-markdown");
    expect(Array.from(preview?.querySelectorAll("h2") ?? [], (node) => node.id)).toEqual([
      "相同标题",
      "相同标题-1",
    ]);
    expect(preview?.querySelector("pre > code")?.textContent).toBe("  plain  \n\n");
    expect(preview?.querySelector("table")).toBeInTheDocument();
    expect(preview?.querySelector("pre button")).toBeNull();
  });

  it("updates an open preview from current content and keeps it current after reopening", async () => {
    const user = userEvent.setup();
    const props = {
      handleSubmit: () => {},
      onTitleChange: () => {},
      onContentChange: () => {},
      onTagChange: () => {},
    };
    const { rerender, container } = render(
      <MarkdownEditor {...props} blog={{ title: "预览", content: "## 旧标题\n\n```\nold\n```" }} />
    );
    await user.click(screen.getByRole("button", { name: /预览/ }));
    expect(screen.getByRole("heading", { name: "旧标题" })).toBeInTheDocument();

    const content = "## 新标题\n\n## 新标题\n\n```ts\n\tnew  \n\n```";
    rerender(<MarkdownEditor {...props} blog={{ title: "预览", content }} />);
    expect(screen.queryByRole("heading", { name: "旧标题" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("heading", { name: "新标题" }).map((node) => node.id)).toEqual([
      "新标题",
      "新标题-1",
    ]);
    await user.click(screen.getByRole("button", { name: /关闭预览/ }));
    await user.click(screen.getByRole("button", { name: /预览/ }));
    expect(container.querySelector(".preview-part pre > code")?.textContent).toBe("\tnew  \n\n");
  });

  it("keeps fullscreen when a nested layer has consumed Escape, then lets the next Escape exit", async () => {
    const user = userEvent.setup();
    render(
      <MarkdownEditor
        blog={{ title: "预览", content: "保留正文" }}
        handleSubmit={() => {}}
        onTitleChange={() => {}}
        onContentChange={() => {}}
        onTagChange={() => {}}
      />
    );
    await user.click(screen.getByRole("button", { name: "全屏" }));
    expect(screen.getByRole("dialog", { name: "文章编辑器" })).toBeVisible();
    const consumeEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") event.preventDefault();
    };
    document.addEventListener("keydown", consumeEscape, true);
    try {
      await user.keyboard("{Escape}");
    } finally {
      document.removeEventListener("keydown", consumeEscape, true);
    }
    expect(screen.getByRole("dialog", { name: "文章编辑器" })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("region", { name: "文章编辑器" })).toBeVisible();
  });
});
