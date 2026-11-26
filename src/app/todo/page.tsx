import Content from "@/components/Content";
import { NeuPanel } from "@/components/ui/neu-panel";
import { StyledLink } from "@/components/ui/styled-link";
import { Button, buttonVariants } from "@/components/ui/button";
import { TagTodo } from "@/types/todo";
import { getTodoList } from "@/db/todoAction";
import TodoList from "./TodoList";

interface Props {
  searchParams: Promise<{
    content?: string;
    orderBy?: "desc" | "asc";
    finished?: "true" | "false";
  }>;
}

const Todos = async ({ searchParams }: Props) => {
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
      <Content className="mx-auto max-w-[700px]">
        <main>
          <NeuPanel>
            <h1 className="text-xl font-semibold">待办</h1>
            <p role="status">{unauthenticated ? "登录后可访问获授权的待办。" : result.message}</p>
            {unauthenticated ? (
              <a
                href="/login?returnTo=%2Ftodo"
                className={buttonVariants({ variant: "primary", className: "self-start" })}
              >
                前往登录
              </a>
            ) : forbidden ? (
              <StyledLink href="/profile" className="self-start">
                查看账号
              </StyledLink>
            ) : (
              <form action="/todo" method="get">
                {content ? <input type="hidden" name="content" value={content} /> : null}
                {orderBy ? <input type="hidden" name="orderBy" value={orderBy} /> : null}
                {finished ? <input type="hidden" name="finished" value={finished} /> : null}
                <Button type="submit">重试</Button>
              </form>
            )}
          </NeuPanel>
        </main>
      </Content>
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
    <Content className="mx-auto max-w-[700px]">
      <main>
        <h1 className="sr-only">待办</h1>
        <TodoList todoList={sortedList} filtered={Boolean(finished || content)} />
      </main>
    </Content>
  );
};

export default Todos;
