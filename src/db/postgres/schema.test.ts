// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const config = vi.hoisted(() => ({ schema: "feline_sdk_prod" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/sdk/config", () => ({ getSdkDatabaseSchema: () => config.schema }));
import { applicationObject } from "./schema";
beforeEach(() => {
  config.schema = "feline_sdk_prod";
});
it.each(["users", "Blog", "Checklist", "ChecklistItem", "feline_sdk_lock_installation"] as const)(
  "qualifies %s in the selected production namespace",
  (name) => {
    expect(applicationObject(name).sql).toBe(`"feline_sdk_prod"."${name}"`);
    expect(applicationObject(name).values).toEqual([]);
  }
);
it("keeps the verified local public namespace", () => {
  config.schema = "public";
  expect(applicationObject("users").sql).toBe('"public"."users"');
});
it("qualifies the setup lock and business tables in the actual development namespace", () => {
  config.schema = "feline_sdk_dev";
  expect(applicationObject("feline_sdk_lock_installation").sql).toBe(
    '"feline_sdk_dev"."feline_sdk_lock_installation"'
  );
  expect(applicationObject("Blog").sql).toBe('"feline_sdk_dev"."Blog"');
});
it("rejects arbitrary namespace or relation injection", () => {
  config.schema = 'public"; SELECT 1; --';
  expect(() => applicationObject("users")).toThrow("SCHEMA_BINDING_REJECTED");
  config.schema = "feline_sdk_prod";
  expect(() => applicationObject("users;DROP TABLE users" as never)).toThrow(
    "SCHEMA_BINDING_REJECTED"
  );
});
