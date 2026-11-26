import { BlogStatusPanel } from "@/components/Blog/BlogStatus";
import Content from "@/components/Content";

export default function LoadingTags() {
  return (
    <Content className="mx-auto max-w-[700px]">
      <BlogStatusPanel title="标签统计" description="正在读取标签…" busy />
    </Content>
  );
}
