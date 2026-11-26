import React, { FC } from "react";
import ListItem from "./ListItem";
import Link from "next/link";
import type { CombinedBlog } from "@/types/blog";

export interface pageBean {
  pageNum: number;
  pageSize: number;
  total: number;
}

export interface BlogListProps {
  dataSource: CombinedBlog[];
  pageBean?: pageBean;
}

const BlogList: FC<BlogListProps> = ({ dataSource }) => {
  return (
    <div className="m-3 min-w-0 p-0">
      {dataSource.map((item) => {
        return (
          <Link
            key={item.id}
            href={`/blog/${item.id}`}
            className="block min-w-0 rounded-lg text-foreground no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <ListItem {...item} />
          </Link>
        );
      })}
    </div>
  );
};

export default BlogList;
