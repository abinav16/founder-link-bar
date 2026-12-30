/** Names used by browsers that draw 3D on the processor instead of a graphics card. */
export const isSoftwareRenderer = (name: string) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);

/**
 * True when this device can draw 3D at a usable speed. Without a graphics card
 * the city freezes the page for seconds, which also hits Google's page checker.
 */
export function hasGraphics(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    // Chrome doesn't always report software drawing as slow, so check the name too.
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !isSoftwareRenderer(renderer);
  } catch {
    return false;
  }
}
