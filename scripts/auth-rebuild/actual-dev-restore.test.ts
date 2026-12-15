// @vitest-environment node
import { describe, expect, it } from "vitest";
import { actualDevConnectionUrl, actualDevSequenceRestart } from "./actual-dev-restore";

const sourceRole = "blog_sdk_dev_reader";
const sourceUrl = `postgresql://${sourceRole}:fixture@127.0.0.1:45429/feline_blog_dev`;

describe("actual development restore connection", () => {
  it("binds source and target to distinct roles in the same local database", () => {
    const maintenanceRole = "blog_sdk_dev_migrator";
    const maintenanceUrl = sourceUrl.replace(sourceRole, maintenanceRole);
    expect(actualDevConnectionUrl(sourceUrl, sourceRole)).toBe(sourceUrl);
    expect(actualDevConnectionUrl(maintenanceUrl, maintenanceRole)).toBe(maintenanceUrl);
    expect(() => actualDevConnectionUrl(sourceUrl, maintenanceRole)).toThrow(
      "ACTUAL_DEV_DATABASE_URL_REJECTED"
    );
  });

  it.each([
    sourceUrl.replace("127.0.0.1", "localhost"),
    sourceUrl.replace("45429", "54332"),
    sourceUrl.replace("feline_blog_dev", "feline_blog_sdk_online_dev"),
    `${sourceUrl}?sslmode=disable`,
    sourceUrl.replace(sourceRole, "app_runtime"),
  ])("rejects a connection outside the reviewed binding", (url) => {
    expect(() => actualDevConnectionUrl(url, sourceRole)).toThrow(
      "ACTUAL_DEV_DATABASE_URL_REJECTED"
    );
  });
});

describe("actual development sequence restart", () => {
  it("preserves an empty sequence and skips already used values", () => {
    expect(actualDevSequenceRestart(1, false, 0, 200)).toBe(1);
    expect(actualDevSequenceRestart(1, false, 95, 200)).toBe(96);
    expect(actualDevSequenceRestart(100, true, 95, 200)).toBe(101);
  });

  it("rejects a sequence that cannot allocate another id", () => {
    expect(() => actualDevSequenceRestart(200, true, 15, 200)).toThrow(
      "ACTUAL_DEV_SEQUENCE_VALUE_REJECTED"
    );
  });
});
