import React, { FC } from "react";

import { NeuPanel } from "@/components/ui/neu-panel";
import Tag from "../Tag";
import { CombinedBlog } from "@/types/blog";

const ListItem: FC<CombinedBlog> = (blog) => {
  const { author, title, createdAt, tags = [] } = blog;
  return (
    <NeuPanel
      elevation="flat"
      density="compact"
      className="blog-list-item group mb-2 min-w-0 border-1 border-border text-left transition-all! duration-618! hover:transition-none!"
    >
      <div className="min-w-0 px-1 py-0 text-2xl font-bold [overflow-wrap:anywhere]">{title}</div>
      <div className="my-1 flex min-w-0 flex-wrap items-center justify-between p-0">
        {author?.username ? (
          <Tag className="ml-0 min-w-0 transition-all duration-400 group-hover:!shadow-none [overflow-wrap:anywhere] [&_span]:whitespace-normal">
            {author.username}
          </Tag>
        ) : (
          <div></div>
        )}
        <ul className="m-0 flex min-w-0 list-none flex-wrap items-center gap-1 p-0">
          {tags.map((item) => {
            return (
              <li key={item.tagId} className="min-w-0 p-0">
                <Tag
                  className="min-w-0 transition-all duration-400 group-hover:!shadow-none [overflow-wrap:anywhere] [&_span]:whitespace-normal"
                  color={item.tag.color}
                >
                  {item.tag.content}
                </Tag>
              </li>
            );
          })}
          {createdAt && (
            <li className="p-0">
              <Tag className="transition-all duration-400 group-hover:!shadow-none">
                <time dateTime={new Date(createdAt).toISOString()}>
                  {new Date(createdAt).toDateString()}
                </time>
              </Tag>
            </li>
          )}
        </ul>
      </div>
    </NeuPanel>
  );
};

export default ListItem;
