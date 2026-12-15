import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ChecklistListFilters,
  ChecklistResetFilters,
} from "@/components/Checklist/ChecklistListFilters";
import {
  ChecklistListResults,
  ChecklistListSearchProvider,
} from "@/components/Checklist/ChecklistListSearch";

const navigation = vi.hoisted(() => ({
  params: "q=%E6%97%A7%E7%AD%9B%E9%80%89&expiry=expired",
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/checklists",
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.params),
}));

afterEach(() => {
  navigation.replace.mockReset();
  vi.useRealTimers();
});

describe("ChecklistListFilters", () => {
  it("clears its local query when navigation resets the URL filters", async () => {
    const { rerender } = render(<ChecklistListFilters />, { wrapper: ChecklistListSearchProvider });
    expect(screen.getByRole("textbox", { name: "搜索清单" })).toHaveValue("旧筛选");

    navigation.params = "";
    rerender(<ChecklistListFilters />);

    await waitFor(() => expect(screen.getByRole("textbox", { name: "搜索清单" })).toHaveValue(""));
  });

  it("marks the existing results as previous while a filter request is pending", async () => {
    navigation.params = "";
    let finish: () => void = () => {};
    navigation.replace.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        })
    );
    render(
      <ChecklistListSearchProvider>
        <ChecklistListFilters />
        <ChecklistListResults hasResults>
          <p>原清单结果</p>
        </ChecklistListResults>
      </ChecklistListSearchProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "已过期" }));

    expect(screen.getByText("原清单结果").parentElement).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("以下为上一组条件的结果。")).toBeVisible();
    expect(screen.getByRole("status")).toHaveClass("sr-only");

    await act(async () => finish());
    expect(screen.queryByText("以下为上一组条件的结果。")).not.toBeInTheDocument();
  });

  it("does not announce previous results when there were none", async () => {
    navigation.params = "";
    const request = Promise.withResolvers<void>();
    navigation.replace.mockReturnValueOnce(request.promise);
    render(
      <ChecklistListSearchProvider>
        <ChecklistListFilters />
        <ChecklistListResults hasResults={false}>
          <p>没有符合条件的清单</p>
        </ChecklistListResults>
      </ChecklistListSearchProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "已过期" }));

    expect(screen.getByRole("status")).toHaveTextContent("正在更新清单列表");
    expect(screen.queryByText("以下为上一组条件的结果。")).not.toBeInTheDocument();
    expect(screen.queryByText("没有符合条件的清单")).not.toBeInTheDocument();
    await act(async () => request.resolve());
  });

  it("limits normalized input by code points and cancels a pending edit when cleared", async () => {
    vi.useFakeTimers();
    navigation.params = "q=old&expiry=expired";
    render(<ChecklistListFilters />, { wrapper: ChecklistListSearchProvider });

    const input = screen.getByRole("textbox", { name: "搜索清单" });
    const longTerm = "猫".repeat(49) + "🐈".repeat(50) + "e\u0301";
    const normalized = longTerm.normalize("NFC");
    fireEvent.change(input, { target: { value: ` ${longTerm} ` } });
    expect(input).toHaveValue(` ${longTerm} `);
    fireEvent.change(input, { target: { value: ` ${longTerm}超出 ` } });
    expect(input).toHaveValue(normalized);

    fireEvent.click(screen.getByRole("button", { name: "清空输入" }));
    expect(input).toHaveFocus();
    expect(navigation.replace).toHaveBeenCalledWith("/checklists?expiry=expired", {
      scroll: false,
    });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(navigation.replace).toHaveBeenCalledOnce();
  });

  it("resets the applied filters and discards the pending search", async () => {
    vi.useFakeTimers();
    navigation.params = "q=old&expiry=expired&confirmation=confirmed";
    render(
      <>
        <ChecklistListFilters />
        <ChecklistResetFilters />
      </>,
      { wrapper: ChecklistListSearchProvider }
    );

    const input = screen.getByRole("textbox", { name: "搜索清单" });
    fireEvent.change(input, { target: { value: "待应用的搜索" } });
    fireEvent.click(screen.getByRole("button", { name: "重置筛选" }));
    expect(input).toHaveValue("");
    expect(navigation.replace).toHaveBeenCalledWith("/checklists", { scroll: false });

    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(navigation.replace).toHaveBeenCalledOnce();
  });
});
