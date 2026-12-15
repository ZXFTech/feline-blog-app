import type { ReactNode } from "react";
import Content from "@/components/Content";
import { StyledLink } from "@/components/ui/styled-link";
import { Button, buttonVariants } from "@/components/ui/button";
import type { SAAS_TODO_PATH } from "@/lib/saas/paths";
import { authRetryHref } from "@/lib/auth/sdk/retry-href";
import { TagTodo } from "@/types/todo";
import { getTodoList } from "@/db/todoAction";
import TodoList from "@/app/todo/TodoList";

export interface TodoPageProps {
  searchParams: Promise<{
    content?: string;
    orderBy?: "desc" | "asc";
    finished?: "true" | "false";
  }>;
}

function TodoPageFrame({ navigation, children }: { navigation?: ReactNode; children: ReactNode }) {
  return (
    <Content className="mx-auto max-w-[700px]">
      <main>
        {navigation ? (
          <div className="px-panel-inset-default pt-panel-inset-default">{navigation}</div>
        ) : null}
        <h1 className="px-panel-inset-default pt-panel-inset-default text-xl font-semibold">
          待办
        </h1>
        {children}
      </main>
    </Content>
  );
}

export async function renderTodoPage(
  { searchParams }: TodoPageProps,
  pathname: "/todo" | typeof SAAS_TODO_PATH,
  navigation?: ReactNode
) {
  const { orderBy, finished, content } = await searchParams;
  const isFinished = finished ? (finished === "true" ? true : false) : null;

  const result = await getTodoList({
    orderBy,
    finished: isFinished,
    content,
  });
  if (result.status !== "success") {
    const unauthenticated = result.status === "unauthenticated";
    const forbidden = result.status === "forbidden";
    return (
      <TodoPageFrame navigation={navigation}>
        <div className="flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
          <p role={unauthenticated ? "status" : "alert"}>
            {unauthenticated ? "登录后可查看和管理自己的待办。" : result.message}
          </p>
          {unauthenticated ? (
            <a
              href={authRetryHref("/login", pathname)}
              className={buttonVariants({ variant: "primary", className: "self-start" })}
            >
              前往登录
            </a>
          ) : forbidden ? (
            <StyledLink href="/profile" className="self-start">
              查看账号
            </StyledLink>
          ) : result.status === "temporary_failure" ? (
            <form action={pathname} method="get">
              {content ? <input type="hidden" name="content" value={content} /> : null}
              {orderBy ? <input type="hidden" name="orderBy" value={orderBy} /> : null}
              {finished ? <input type="hidden" name="finished" value={finished} /> : null}
              <Button type="submit">重试</Button>
            </form>
          ) : (
            <StyledLink href={pathname} className="self-start">
              重置筛选
            </StyledLink>
          )}
        </div>
      </TodoPageFrame>
    );
  }
  const { todoList } = result.data;

  const sortedList = {} as { [key: string]: TagTodo[] };
  (todoList || []).forEach((todo) => {
    const date = new Date(todo.createAt!);
    const dateKey = [
      date.getUTCFullYear(),
      (date.getUTCMonth() + 1).toString().padStart(2, "0"),
      (date.getUTCDate() + 1).toString().padStart(2, "0"),
    ].join("-");
    const tagTodo = {
      ...todo,
      tags: todo.tags.map((item) => item.tag),
    };
    if (sortedList[dateKey]) {
      sortedList[dateKey].push(tagTodo);
    } else {
      sortedList[dateKey] = [tagTodo];
    }
  });

  return (
    <TodoPageFrame navigation={navigation}>
      <TodoList todoList={sortedList} filtered={Boolean(finished || content)} />
    </TodoPageFrame>
  );
}
