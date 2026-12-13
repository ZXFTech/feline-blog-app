import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import RouteError from "@/app/error";
import GlobalError from "@/app/global-error";
import Loading from "@/app/loading";
import { AppLoadingState } from "./AppStatus";

it("uses non-interactive skeletons and screen-reader status during page loading", () => {
  const { container, rerender } = render(<Loading />);
  expect(screen.getByRole("status")).toHaveTextContent("正在加载页面…");
  expect(screen.getByRole("status")).toHaveClass("sr-only");
  expect(container.querySelector('[aria-busy="true"] [data-slot="skeleton"]')).toHaveAttribute(
    "aria-hidden",
    "true"
  );
  expect(screen.queryByRole("button")).not.toBeInTheDocument();

  rerender(<AppLoadingState title="账号与安全" message="正在核验身份…" />);
  expect(screen.getByRole("heading", { name: "账号与安全" })).toBeVisible();
  expect(screen.getByRole("status")).toHaveTextContent("正在核验身份…");
});

it("keeps keyboard focus and prevents repeat activation while retrying", async () => {
  const user = userEvent.setup();
  const completion = Promise.withResolvers<void>();
  const retry = vi.fn(() => completion.promise);
  render(<RouteError retry={retry} />);

  expect(screen.getByRole("alert")).toHaveTextContent("页面暂时无法加载");
  await user.tab();
  const button = screen.getByRole("button", { name: "重试" });
  expect(button).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveAccessibleName("重试");
  expect(screen.getByRole("status")).toHaveClass("sr-only");
  expect(screen.getByRole("status")).toHaveTextContent("正在重试…");

  await user.keyboard("{Enter}");
  await user.click(button);
  expect(retry).toHaveBeenCalledOnce();

  await act(async () => completion.resolve());
  expect(button).not.toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveAccessibleName("重试");
  expect(button).toHaveFocus();
});

it("can render the root error as a document without the root layout", () => {
  const markup = renderToStaticMarkup(<GlobalError retry={() => {}} />);
  const page = new DOMParser().parseFromString(markup, "text/html");

  expect(page.documentElement.getAttribute("lang")).toBe("zh-CN");
  expect(page.title).toContain("页面暂时无法加载");
  expect(page.body.querySelector("script")?.textContent).toContain("donmiss-theme");
  expect(page.body.querySelector("main h1")?.textContent).toBe("页面暂时无法加载");
  expect(page.body.querySelector("button")?.textContent).toBe("重试");
});
