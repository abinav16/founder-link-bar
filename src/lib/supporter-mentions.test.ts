import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SUPPORTER_PRICES_USD, SUPPORTER_SPOTS } from "./supporter";

// These files can't import the price, so a change has to be caught here.
const FILES = ["public/llms.txt", "src/lib/blog.ts", "src/content/blog/free-marketing-tools-for-startups.md", "src/content/blog/free-marketing-ideas-for-startups.md", "src/components/blog/FreeListingSites.tsx"];

describe("Supporter prices written as plain text", () => {
  it.each(FILES)("%s shows today's prices", (file) => {
    const { monthly, yearly } = SUPPORTER_PRICES_USD;
    expect(readFileSync(file, "utf8")).toMatch(new RegExp(`\\$${monthly}(/| a )month or \\$${yearly}(/| a )year`));
  });
  it("llms.txt shows the number of spots", () => expect(readFileSync("public/llms.txt", "utf8")).toContain(`only ${SUPPORTER_SPOTS} startups`));
});
