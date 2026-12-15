import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SEARCH_DEBOUNCE_MS, useListSearch } from "@/hooks/use-list-search";

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  params: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/results",
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
}));

it("queries 600 ms after the latest search input", () => {
  vi.useFakeTimers();
  try {
    const { result } = renderHook(() => useListSearch({ delayMs: SEARCH_DEBOUNCE_MS }));
    act(() => result.current.setContent("first"));
    act(() => vi.advanceTimersByTime(500));
    act(() => result.current.setContent("latest"));
    act(() => vi.advanceTimersByTime(599));
    expect(navigation.router.replace).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith("/results?content=latest", {
      scroll: false,
    });
  } finally {
    vi.useRealTimers();
  }
});

it("submits the typed search with an explicit sort and consumes the debounce", () => {
  vi.useFakeTimers();
  navigation.router.replace.mockClear();
  try {
    const { result } = renderHook(() => useListSearch({ delayMs: SEARCH_DEBOUNCE_MS }));
    act(() => result.current.setContent("typed search"));
    act(() => result.current.update({ orderBy: "asc", content: result.current.content }));
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS));

    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(
      "/results?orderBy=asc&content=typed+search",
      { scroll: false }
    );
  } finally {
    vi.useRealTimers();
  }
});
