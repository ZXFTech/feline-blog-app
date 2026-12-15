"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { NeuSurface } from "@/components/ui/neu-surface";
import { blogEditPath } from "@/lib/blog/management-paths";

interface Props {
  blogId: number;
}

const BlogEditBar = ({ blogId }: Props) => {
  const router = useRouter();

  const editBlog = () => {
    router.push(blogEditPath(blogId));
  };

  return (
    <NeuSurface>
      <Button materialIcon="edit" onClick={editBlog}>
        编辑
      </Button>
    </NeuSurface>
  );
};

export default BlogEditBar;
