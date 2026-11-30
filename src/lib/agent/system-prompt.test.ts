// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { agentSystemPrompt, nextTuesdayDateHint, nextWeekTuesday } from "@/lib/agent/system-prompt";

describe("relative date context", () => {
  it("resolves next calendar week's Tuesday instead of the nearest Tuesday", () => {
    expect(nextWeekTuesday("Asia/Shanghai", new Date("2026-09-26T10:00:00Z"))).toBe("2026-09-29");
    expect(nextWeekTuesday("Asia/Shanghai", new Date("2026-09-28T10:00:00Z"))).toBe("2026-10-06");
    expect(nextWeekTuesday("Asia/Shanghai", new Date("2026-09-27T10:00:00Z"))).toBe("2026-09-29");
    expect(agentSystemPrompt("Asia/Shanghai", new Date("2026-09-26T10:00:00Z"))).toContain(
      'scheduledDate="2026-09-29"'
    );
  });

  it("normalizes an explicit next Tuesday but rejects negation and conflicting dates", () => {
    const now = new Date("2026-09-26T10:00:00Z");
    expect(nextTuesdayDateHint("创建下周二出门的清单", "Asia/Shanghai", now)).toBe("2026-09-29");
    expect(nextTuesdayDateHint("创建下周二 2026-09-29 出门的清单", "Asia/Shanghai", now)).toBe("2026-09-29");
    expect(nextTuesdayDateHint("不是下周二", "Asia/Shanghai", now)).toBeNull();
    expect(nextTuesdayDateHint("创建下周二 2026-10-06 出门的清单", "Asia/Shanghai", now)).toBeNull();
  });
});
