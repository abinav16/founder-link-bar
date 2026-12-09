import { describe, expect, it } from "vitest";
import { resolvePinnedInstallId, siteInstallKey } from "./application-install-id";

const PINFORGE_ID = "8c73afd2-968b-4fa6-8d7c-279858304fee";
const BUILDWHATTER_ID = "0f4b14a2-e1f1-49e8-a3c5-b8f1e53c4360";
const KIND_BYTE_ID = "b5885d95-8af8-465a-9b61-f26eb1518cc0";

describe("application installation identity", () => {
  it("keeps a root site's legacy host-only key stable", () => {
    expect(siteInstallKey("https://www.kindbyte.co.uk/")).toBe("kindbyte.co.uk");
  });

  it("gives products on different paths of one domain different keys", () => {
    expect(siteInstallKey("https://kindbyte.co.uk/pinforge")).toBe("kindbyte.co.uk/pinforge");
    expect(siteInstallKey("https://kindbyte.co.uk/buildwhatter/")).toBe("kindbyte.co.uk/buildwhatter");
  });

  it("treats trailing slashes, tracking queries and hashes as the same installation", () => {
    expect(siteInstallKey("https://kindbyte.co.uk/buildwhatter/?utm_source=reddit#details"))
      .toBe("kindbyte.co.uk/buildwhatter");
  });

  it("reuses the ID already issued for the exact path", () => {
    const result = resolvePinnedInstallId({
      rawUrl: "https://kindbyte.co.uk/buildwhatter/",
      fallback: crypto.randomUUID(),
      savedIds: { "kindbyte.co.uk/buildwhatter": BUILDWHATTER_ID },
      siteChanged: false,
    });
    expect(result.id).toBe(BUILDWHATTER_ID);
  });

  it("does not carry Pinforge's ID to BuildWhatter when the path changes", () => {
    const result = resolvePinnedInstallId({
      rawUrl: "https://kindbyte.co.uk/buildwhatter/",
      fallback: PINFORGE_ID,
      savedIds: { "kindbyte.co.uk/pinforge": PINFORGE_ID },
      siteChanged: true,
      createId: () => BUILDWHATTER_ID,
    });
    expect(result.id).toBe(BUILDWHATTER_ID);
  });

  it("migrates an old draft away from a host-only ID belonging to another product", () => {
    const result = resolvePinnedInstallId({
      rawUrl: "https://kindbyte.co.uk/buildwhatter/",
      fallback: PINFORGE_ID,
      savedIds: { "kindbyte.co.uk": PINFORGE_ID },
      siteChanged: false,
      createId: () => BUILDWHATTER_ID,
    });
    expect(result.id).toBe(BUILDWHATTER_ID);
  });

  it("preserves a freshly generated first-attempt ID when the URL is unchanged", () => {
    const result = resolvePinnedInstallId({
      rawUrl: "https://kindbyte.co.uk",
      fallback: KIND_BYTE_ID,
      savedIds: {},
      siteChanged: false,
    });
    expect(result.id).toBe(KIND_BYTE_ID);
  });
});
