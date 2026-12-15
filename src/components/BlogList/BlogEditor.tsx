"use client";

import { BlogEditorSession } from "@/components/BlogList/BlogEditorSession";
import {
  getBlogDraft,
  getBlogEditorData,
  publishBlogDraft,
  saveBlogDraft,
} from "@/db/blogDraftAction";
import type { DraftAdapter } from "@/lib/blog/draft-controller";
import { BLOG_NEW_PATH } from "@/lib/blog/management-paths";
import type { BlogEditorSeed } from "@/types/blog-draft";
import type { TagData } from "@/components/TagEditor";
import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getAllTags } from "@/db/tagAction";
import type { ActionResult } from "@/lib/server/actionResult";
import { Button } from "@/components/ui/button";
import { LoadingStatus } from "@/components/ui/skeleton";
import { StyledLink } from "@/components/ui/styled-link";

const adapter: DraftAdapter = {
  save: saveBlogDraft,
  publish: publishBlogDraft,
  load: (draftId, blogId) => (blogId === null ? getBlogDraft(draftId) : getBlogEditorData(blogId)),
  onSaved(draftId) {
    if (window.location.pathname !== BLOG_NEW_PATH) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("draft") === draftId) return;
    url.searchParams.set("draft", draftId);
    window.history.replaceState(window.history.state, "", url);
  },
};
const noOptions: TagData[] = [];

export default function BlogEditor({
  seed,
  initialTagOptions,
}: {
  seed: BlogEditorSeed;
  initialTagOptions: ActionResult<TagData[]>;
}) {
  const router = useRouter();
  const [tagOptions, setTagOptions] = useState(initialTagOptions);
  const [readingTags, setReadingTags] = useState(false);
  const [tagReceipt, setTagReceipt] = useState("");
  const reading = useRef(false);
  const tagTrigger = useRef<HTMLButtonElement>(null);
  const retryTagsButton = useRef<HTMLButtonElement>(null);

  async function reloadTags() {
    if (reading.current) return;
    reading.current = true;
    setReadingTags(true);
    setTagReceipt("");
    try {
      const result = await getAllTags();
      if (result.status === "success") {
        if (retryTagsButton.current && document.activeElement === retryTagsButton.current) {
          tagTrigger.current?.focus();
        }
        setTagReceipt("已重新读取现有标签。");
      }
      setTagOptions(result);
    } catch {
      setTagOptions({ status: "temporary_failure", message: "暂时无法读取已有标签。" });
    } finally {
      reading.current = false;
      setReadingTags(false);
    }
  }

  const navigate = useCallback(
    (href: string) => {
      router.push(href);
    },
    [router]
  );
  return (
    <main>
      <BlogEditorSession
        pageTitle={seed.blogId === null ? "新建文章" : "编辑文章"}
        seed={seed}
        adapter={adapter}
        optionTags={tagOptions.status === "success" ? tagOptions.data : noOptions}
        tagEditorTriggerRef={tagTrigger}
        tagOptionsNotice={
          <>
            <LoadingStatus>{readingTags ? "正在读取已有标签" : tagReceipt}</LoadingStatus>
            {tagOptions.status !== "success" ? (
              <div className="flex flex-wrap items-center gap-panel-gap-default p-0">
                <p role="alert">暂时无法读取已有标签，当前编辑内容已保留。</p>
                {tagOptions.status === "unauthenticated" ? (
                  <StyledLink href="/login" target="_blank" rel="noopener noreferrer">
                    在新标签页登录
                  </StyledLink>
                ) : null}
                <Button
                  ref={retryTagsButton}
                  loading={readingTags}
                  focusableWhenDisabled
                  onClick={() => void reloadTags()}
                >
                  重新读取已有标签
                </Button>
              </div>
            ) : null}
          </>
        }
        onNavigate={navigate}
      />
    </main>
  );
}
