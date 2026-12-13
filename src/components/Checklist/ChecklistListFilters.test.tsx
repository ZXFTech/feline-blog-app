import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ChecklistListFilters } from "@/components/Checklist/ChecklistListFilters";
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
      () => new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    render(
      <ChecklistListSearchProvider>
        <ChecklistListFilters />
        <ChecklistListResults>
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
});
