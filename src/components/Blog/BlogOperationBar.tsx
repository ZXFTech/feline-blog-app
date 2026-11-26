"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { StyledLink } from "@/components/ui/styled-link";
import { favoriteBlog, likeBlog } from "@/db/blogAction";
import { cn } from "@/lib/utils";

interface Props {
  likes: number;
  favorite: number;
  id: number;
  isLiked: boolean;
  isFavorite: boolean;
}

const interactions = {
  like: { name: "点赞", update: likeBlog },
  favorite: { name: "收藏", update: favoriteBlog },
};

type Interaction = keyof typeof interactions;

export default function BlogOperationBar({ likes, favorite, id, isFavorite, isLiked }: Props) {
  const [confirmed, setConfirmed] = useState({
    like: { enabled: isLiked, count: likes },
    favorite: { enabled: isFavorite, count: favorite },
  });
  const [pending, setPending] = useState<Interaction | null>(null);
  const [receipt, setReceipt] = useState("");
  const [failure, setFailure] = useState<{ message: string; signIn?: boolean } | null>(null);
  const inFlight = useRef(false);

  async function update(kind: Interaction) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(kind);
    setReceipt("");
    setFailure(null);

    const { name, update: request } = interactions[kind];
    const enabled = !confirmed[kind].enabled;
    const action = enabled ? name : `取消${name}`;
    try {
      const result = await request(id, enabled);
      if (result.status !== "success") {
        setFailure({
          message:
            result.status === "unauthenticated"
              ? `请登录后${action}。`
              : `${action}失败。${result.message}`,
          signIn: result.status === "unauthenticated",
        });
        return;
      }
      setConfirmed((previous) => ({ ...previous, [kind]: result.data }));
      setReceipt(`已${result.data.enabled ? name : `取消${name}`}`);
    } catch {
      setFailure({ message: `${action}失败，请重试。` });
    } finally {
      setPending(null);
      inFlight.current = false;
    }
  }

  return (
    <div className="mt-2 flex min-w-0 flex-col gap-2 p-0">
      <div role="group" aria-label="文章互动" className="flex flex-wrap items-center gap-2 p-0">
        <Button
          size="lg"
          aria-label="点赞"
          aria-pressed={confirmed.like.enabled}
          aria-describedby={`blog-like-count-${id}`}
          aria-busy={pending === "like"}
          focusableWhenDisabled
          disabled={pending !== null}
          loading={pending === "like"}
          materialIcon="favorite"
          className={cn(
            confirmed.like.enabled &&
              "text-red-500! [&_.material-symbols-outlined]:[font-variation-settings:'FILL'_1]"
          )}
          onClick={() => void update("like")}
        >
          <span id={`blog-like-count-${id}`} className="font-medium tracking-wider">
            {confirmed.like.count}
          </span>
        </Button>
        <Button
          size="lg"
          aria-label="收藏"
          aria-pressed={confirmed.favorite.enabled}
          aria-describedby={`blog-favorite-count-${id}`}
          aria-busy={pending === "favorite"}
          focusableWhenDisabled
          disabled={pending !== null}
          loading={pending === "favorite"}
          materialIcon={confirmed.favorite.enabled ? "bookmark_added" : "bookmark_add"}
          className={cn(confirmed.favorite.enabled && "text-blue-500!")}
          onClick={() => void update("favorite")}
        >
          <span id={`blog-favorite-count-${id}`} className="font-medium tracking-wider">
            {confirmed.favorite.count}
          </span>
        </Button>
      </div>
      <span className="sr-only" role="status">
        {receipt}
      </span>
      {failure ? (
        <div className="flex flex-wrap items-center gap-2 p-0">
          <p role="alert">{failure.message}</p>
          {failure.signIn ? <StyledLink href="/login">登录</StyledLink> : null}
        </div>
      ) : null}
    </div>
  );
}
