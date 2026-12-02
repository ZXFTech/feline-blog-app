import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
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
    optionTags,
    tagOptionsNotice,
  }: {
    optionTags: TagData[];
    tagOptionsNotice: ReactNode;
  }) => (
    <>
      <input aria-label="草稿标题" defaultValue="原来的标题" />
      {tagOptionsNotice}
      <output aria-label="可选标签">{optionTags.map((tag) => tag.content).join(",")}</output>
    </>
  ),
}));

it("retries available tags without replacing the editor or current title", async () => {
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
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法读取已有标签");
  fireEvent.click(screen.getByRole("button", { name: "重新读取已有标签" }));

  expect(await screen.findByText("已重新读取现有标签。")).toBeInTheDocument();
  expect(screen.getByLabelText("可选标签")).toHaveTextContent("工作");
  expect(title).toHaveValue("未提交的标题");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
