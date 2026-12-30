import { afterEach, expect, test, vi } from "vitest";
import { allChoices, api, label, money } from "./api";

afterEach(() => vi.unstubAllGlobals());

test("API errors retain server messages and only string field messages", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        message: "Invalid request",
        fields: { name: "Required", count: 2 },
      }),
    }),
  );
  await expect(api("/organizations")).rejects.toMatchObject({
    message: "Invalid request",
    fields: { name: "Required" },
  });
});

test("API uses a fallback for a malformed error and sends request headers", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, json: async () => null })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ id: "saved" }) });
  vi.stubGlobal("fetch", fetchMock);
  await expect(api("/organizations")).rejects.toThrow("The request failed");
  await expect(api("/organizations", { method: "POST" })).resolves.toEqual({
    id: "saved",
  });
  expect(fetchMock.mock.calls[1][1].headers).toMatchObject({
    "Content-Type": "application/json",
    "X-Accountable-Request": "1",
  });
});

test("choice pagination keeps requesting until all results are returned", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [{ id: "one", name: "One" }], total: 2 }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ items: [{ id: "two", name: "Two" }], total: 2 }),
    });
  vi.stubGlobal("fetch", fetchMock);
  await expect(allChoices("/contacts?status=lead")).resolves.toHaveLength(2);
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
    "/api/contacts?status=lead&page_size=100&page=1",
    "/api/contacts?status=lead&page_size=100&page=2",
  ]);
});

test("money and labels format the UI values", () => {
  expect(money(123456)).toBe("$1,234.56");
  expect(label("qualified_contact")).toBe("Qualified_contact");
  expect(label("")).toBe("");
});
