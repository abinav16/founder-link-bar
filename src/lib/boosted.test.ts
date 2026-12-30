import { expect, it, vi } from "vitest";
import { getBoostedIds } from "./boosted";
const client = (r: unknown) => ({ rpc: async () => r }) as never;

it("reads running packs in either shape, and shows no gold when the read fails", async () => {
  expect([...(await getBoostedIds(client({ data: ["a", "b"] })))]).toEqual(["a", "b"]);
  expect([...(await getBoostedIds(client({ data: [{ boosted_startup_ids: "a" }] })))]).toEqual(["a"]);
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await getBoostedIds(client({ data: null, error: { message: "missing" } }))).size).toBe(0);
});
