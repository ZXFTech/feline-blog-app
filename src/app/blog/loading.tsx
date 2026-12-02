import { BlogStatusPanel } from "@/components/Blog/BlogStatus";
import Content from "@/components/Content";

export default function LoadingBlog() {
  return (
    <Content className="mx-auto max-w-[700px]">
      <BlogStatusPanel title="文章" description="正在读取文章…" busy />
    </Content>
  );
}
