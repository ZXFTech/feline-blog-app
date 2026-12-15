import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  hasTodoRoles: vi.fn(),
  transaction: vi.fn(),
  findMany: vi.fn(),
  count: vi.fn(),
  updateMany: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  tagUpsert: vi.fn(),
}));
vi.mock("@/lib/auth/userAuth", () => ({ hasTodoRoles: mocks.hasTodoRoles }));
vi.mock("@/lib/logger/Logger", () => ({ default: { error: vi.fn() } }));
vi.mock("@/db/client", () => ({
  default: {
    $transaction: mocks.transaction,
    todo: {
      findMany: mocks.findMany,
      count: mocks.count,
      updateMany: mocks.updateMany,
      findFirst: mocks.findFirst,
    },
  },
}));

import {
  addTodo,
  deleteTodo,
  getTodoById,
  getTodoByTags,
  getTodoList,
  updateTodo,
} from "./todoAction";

describe("todo actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.hasTodoRoles.mockResolvedValue({
      status: "success",
      data: { id: "user-1", role: "USER" },
    });
    mocks.transaction.mockImplementation(async (value: unknown) => {
      if (Array.isArray(value)) return [[], 4, 2];
      return (value as (tx: unknown) => unknown)({
        tag: { upsert: mocks.tagUpsert },
        todo: { findFirst: mocks.findFirst, create: mocks.create, update: mocks.update },
      });
    });
  });

  it("AC-2 denies anonymous reads and writes before data access", async () => {
    mocks.hasTodoRoles.mockResolvedValue({ status: "unauthenticated", message: "请登录" });

    await expect(getTodoList()).resolves.toMatchObject({ status: "unauthenticated" });
    await expect(addTodo({ content: "cat" })).resolves.toMatchObject({ status: "unauthenticated" });
    await expect(updateTodo({ id: 7, finished: true })).resolves.toMatchObject({
      status: "unauthenticated",
    });
    await expect(deleteTodo(7)).resolves.toMatchObject({ status: "unauthenticated" });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });

  it("AC-3 AC-11 scopes lists and totals while keeping filter semantics distinct", async () => {
    await expect(
      getTodoList({ finished: false, content: " cat ", orderBy: "asc" })
    ).resolves.toEqual({ status: "success", data: { todoList: [], total: 4, finished: 2 } });

    expect(mocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: "user-1",
          delete: false,
          finished: false,
          content: { contains: "cat", mode: "insensitive" },
        },
        include: { tags: { where: { tag: { userId: "user-1" } }, include: { tag: true } } },
        orderBy: { createAt: "asc" },
      })
    );
    expect(mocks.count).toHaveBeenNthCalledWith(1, { where: { userId: "user-1", delete: false } });
    expect(mocks.count).toHaveBeenNthCalledWith(2, {
      where: { userId: "user-1", delete: false, finished: true },
    });
  });

  it("AC-8 rejects Todo and tag values beyond their maximums", async () => {
    await expect(addTodo({ content: "a".repeat(501), tags: [] })).resolves.toMatchObject({
      status: "invalid_input",
    });
    await expect(
      addTodo({ content: "cat", tags: [{ content: "a".repeat(51), color: "blue" }] })
    ).resolves.toMatchObject({ status: "invalid_input" });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("AC-9 writes tags and the Todo through one interactive transaction", async () => {
    mocks.tagUpsert.mockResolvedValue({ id: 8 });
    mocks.create.mockResolvedValue({ id: 3, content: "cat" });

    await expect(
      addTodo({ content: " cat ", tags: [{ content: " pet ", color: " blue " }] })
    ).resolves.toEqual({ status: "success", data: { result: { id: 3, content: "cat" } } });
    expect(mocks.tagUpsert).toHaveBeenCalledWith({
      where: { userId_content: { userId: "user-1", content: "pet" } },
      update: { color: "blue" },
      create: { content: "pet", color: "blue", userId: "user-1" },
    });
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "user-1", finished: false }),
      })
    );
  });

  it("AC-3 hides another user's Todo as not found during update", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(updateTodo({ id: 7, content: "cat" })).resolves.toMatchObject({
      status: "not_found",
    });
    expect(mocks.findFirst).toHaveBeenCalledWith({
      where: { id: 7, userId: "user-1", delete: false },
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("AC-3 keeps the owner check on the update itself", async () => {
    mocks.findFirst.mockResolvedValue({ id: 7 });
    mocks.update.mockResolvedValue({ id: 7 });

    await expect(updateTodo({ id: 7, finished: true })).resolves.toEqual({
      status: "success",
      data: { id: 7 },
    });
    expect(mocks.update).toHaveBeenCalledWith({
      where: { id: 7, userId: "user-1", delete: false },
      data: { finished: true },
    });
  });

  it("AC-3 AC-10 soft deletes by requested target state and owner", async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 });

    await expect(deleteTodo(7)).resolves.toEqual({ status: "success", data: { todoId: 7 } });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: 7, userId: "user-1" },
      data: { delete: true },
    });
  });

  it("AC-3 excludes deleted and foreign records from detail reads", async () => {
    mocks.findFirst.mockResolvedValue(null);

    await expect(getTodoById(7)).resolves.toMatchObject({ status: "not_found" });
    expect(mocks.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 7, userId: "user-1", delete: false } })
    );
  });

  it("filters and projects only the current user's tags on their todos", async () => {
    const start = new Date("2026-12-01T00:00:00Z");
    const end = new Date("2026-12-02T00:00:00Z");
    mocks.findMany.mockResolvedValue([]);

    await expect(getTodoByTags(["pet"], start, end)).resolves.toMatchObject({ status: "success" });
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        tags: { some: { tag: { userId: "user-1", content: { in: ["pet"] } } } },
        createAt: { gte: start, lte: end },
        delete: false,
      },
      include: { tags: { where: { tag: { userId: "user-1" } }, include: { tag: true } } },
    });
  });
});
