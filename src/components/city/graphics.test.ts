import { describe, expect, it } from "vitest";
import { isSoftwareRenderer } from "./graphics";

describe("isSoftwareRenderer", () => {
  it("spots browsers without a graphics card", () => {
    for (const name of [
      "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
      "llvmpipe (LLVM 15.0.7, 256 bits)",
      "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)",
    ]) expect(isSoftwareRenderer(name)).toBe(true);
  });
  it("keeps the city on normal phones and computers", () => {
    for (const name of [
      "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)",
      "Apple GPU",
      "Adreno (TM) 740",
      "Mali-G78",
      "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)",
      "WebKit WebGL",
    ]) expect(isSoftwareRenderer(name)).toBe(false);
  });
});
