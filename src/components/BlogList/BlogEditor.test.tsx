import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode, Ref } from "react";
import { expect, it, vi } from "vitest";
import BlogEditor from "@/components/BlogList/BlogEditor";
import { getAllTags } from "@/db/tagAction";
import type { TagData } from "@/components/TagEditor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/db/blogDraftAction", () => ({
  getBlogDraft: vi.fn(),
  getBlogEditorData: vi.fn(),
  publishBlogDraft: vi.fn(),
  saveBlogDraft: vi.fn(),
}));
vi.mock("@/db/tagAction", () => ({ getAllTags: vi.fn() }));
vi.mock("@/components/BlogList/BlogEditorSession", () => ({
  BlogEditorSession: ({
    pageTitle,
    optionTags,
    tagOptionsNotice,
    tagEditorTriggerRef,
  }: {
    pageTitle: string;
    optionTags: TagData[];
    tagOptionsNotice: ReactNode;
    tagEditorTriggerRef: Ref<HTMLButtonElement>;
  }) => (
    <>
      <h1>{pageTitle}</h1>
      <input aria-label="草稿标题" defaultValue="原来的标题" />
      <button ref={tagEditorTriggerRef}>编辑标签</button>
      {tagOptionsNotice}
      <output aria-label="可选标签">{optionTags.map((tag) => tag.content).join(",")}</output>
    </>
  ),
}));

it.each([true, false])(
  "preserves editor state and restores retry focus only when still active (%s)",
  async (keepRetryFocus) => {
    vi.mocked(getAllTags).mockResolvedValueOnce({
      status: "success",
      data: [
        {
          id: 1,
          userId: "author",
          content: "工作",
          color: "#000000",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
    });
    render(
      <BlogEditor
        seed={{
          draftId: null,
          blogId: null,
          title: "",
          content: "",
          tags: [],
          revision: 0,
          publishedRevision: 0,
          savedAt: null,
        }}
        initialTagOptions={{ status: "temporary_failure", message: "private failure details" }}
      />
    );

    const title = screen.getByRole("textbox", { name: "草稿标题" });
    fireEvent.change(title, { target: { value: "未提交的标题" } });
    expect(screen.getByRole("heading", { name: "新建文章" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("暂时无法读取已有标签");
    const retry = screen.getByRole("button", { name: "重新读取已有标签" });
    retry.focus();
    fireEvent.click(retry);
    if (!keepRetryFocus) title.focus();

    expect(await screen.findByText("已重新读取现有标签。")).toBeInTheDocument();
    expect(screen.getByLabelText("可选标签")).toHaveTextContent("工作");
    expect(title).toHaveValue("未提交的标题");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(keepRetryFocus ? screen.getByRole("button", { name: "编辑标签" }) : title).toHaveFocus();
  }
);
