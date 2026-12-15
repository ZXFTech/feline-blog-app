import { expect, it } from "vitest";
import { maintenanceResponse } from "./maintenance-response";

it.each([false, true])(
  "returns direct HTTP 503 recovery links for authenticated=%s",
  async (authenticated) => {
    const response = authenticated ? maintenanceResponse(true) : maintenanceResponse();
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");

    const page = new DOMParser().parseFromString(await response.text(), "text/html");
    expect(page.documentElement.getAttribute("lang")).toBe("zh-CN");
    expect(page.querySelector("main h1")?.textContent).toBe("业务维护中");
    const links = Array.from(page.querySelectorAll('nav[aria-label="账号操作"] a'));
    expect(links.map((link) => [link.getAttribute("href"), link.textContent])).toEqual([
      ["/login", "前往登录"],
      ...(authenticated ? [["/profile", "检查账号状态"]] : []),
    ]);
    expect(page.querySelector("script,link,img,iframe,form")).toBeNull();
  }
);
