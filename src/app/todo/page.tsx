import { renderTodoPage, type TodoPageProps } from "@/app/todo/render-todo-page";

export default function TodoPage(props: TodoPageProps) {
  return renderTodoPage(props, "/todo");
}
