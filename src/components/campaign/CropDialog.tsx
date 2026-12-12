import { useEffect, useRef, useState } from "react";
import { Loader2, ZoomIn, ZoomOut } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BANNER_DESKTOP, BANNER_MOBILE } from "@/lib/banner-ads";

export type Slot = "desktop" | "mobile";
export const SPECS = { desktop: BANNER_DESKTOP, mobile: BANNER_MOBILE } as const;

const MAX_ZOOM = 4;
const MAX_PNG_BYTES = 1024 * 1024;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** Average colour around the picture's border, so added space blends in. */
function edgeColour(img: HTMLImageElement): string {
  const n = 24;
  const c = document.createElement("canvas");
  c.width = n;
  c.height = n;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return "#ffffff";
  g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data;
  let r = 0, gr = 0, b = 0, count = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    if ((x > 0 && x < n - 1 && y > 0 && y < n - 1) || d[i + 3] < 200) continue;
    r += d[i]; gr += d[i + 1]; b += d[i + 2]; count++;
  }
  return count ? hex(r / count, gr / count, b / count) : "#ffffff";
}

// Everything is measured in frame widths: the frame is 1 wide and 1 / ratio high.
// zoom 1 covers the frame exactly; below 1 the whole picture starts to show.
type Place = { zoom: number; x: number; y: number };

function measure(img: { naturalWidth: number; naturalHeight: number }, ratio: number, zoom: number) {
  const tall = 1 / ratio;
  const cover = Math.max(1 / img.naturalWidth, tall / img.naturalHeight);
  return { w: img.naturalWidth * cover * zoom, h: img.naturalHeight * cover * zoom, tall };
}

async function render(img: HTMLImageElement, slot: Slot, place: Place, fill: string, source: File): Promise<File> {
  const spec = SPECS[slot];
  const ratio = spec.width / spec.height;
  const { w, h, tall } = measure(img, ratio, place.zoom);
  // Keep the picture's own detail, up to double the required size.
  const width = Math.round(clamp(img.naturalWidth / w, spec.width, spec.width * 2));
  const height = Math.round(width / ratio);
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d");
  if (!g) throw new Error("no canvas");
  g.imageSmoothingQuality = "high";
  g.fillStyle = fill;
  g.fillRect(0, 0, width, height);
  g.drawImage(img, (0.5 + place.x - w / 2) * width, (tall / 2 + place.y - h / 2) * width, w * width, h * width);
  const blob = (type: string, quality?: number) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("no blob"))), type, quality));
  // Photos become JPG; logos and flat artwork stay crisp as PNG unless that gets heavy.
  const flat = source.type === "image/jpeg" ? null : await blob("image/png");
  const out = flat && flat.size <= MAX_PNG_BYTES ? flat : await blob("image/jpeg", 0.92);
  const ext = out.type === "image/png" ? "png" : "jpg";
  return new File([out], `${source.name.replace(/\.[^.]+$/, "")}-${slot}.${ext}`, { type: out.type });
}

export function CropDialog({ file, slot, followUp, onSave, onClose }: {
  file: File;
  slot: Slot;
  /** True when this is the same picture again, now for the other banner. */
  followUp: boolean;
  onSave: (cropped: File) => void;
  onClose: () => void;
}) {
  const spec = SPECS[slot];
  const ratio = spec.width / spec.height;
  const label = slot === "desktop" ? "wide banner" : "phone banner";
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState<Place>({ zoom: 1, x: 0, y: 0 });
  const [fill, setFill] = useState("#ffffff");
  const [match, setMatch] = useState("#ffffff");
  const [saving, setSaving] = useState(false);
  const [frame, setFrame] = useState<HTMLDivElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    let live = true;
    el.onload = () => {
      if (!live) return;
      const edge = edgeColour(el);
      setMatch(edge);
      setFill(edge);
      setImg(el);
    };
    el.onerror = () => live && setFailed(true);
    el.src = url;
    return () => { live = false; URL.revokeObjectURL(url); };
  }, [file]);

  const showAll = img ? (() => { const m = measure(img, ratio, 1); return Math.min(1 / m.w, m.tall / m.h); })() : 1;

  const change = (next: (p: Place) => Place) => {
    if (!img) return;
    setPlace((p) => {
      const n = next(p);
      const zoom = clamp(n.zoom, showAll, MAX_ZOOM);
      const { w, h, tall } = measure(img, ratio, zoom);
      // A picture larger than the frame always covers it; a smaller one stays inside.
      const mx = Math.abs(w - 1) / 2;
      const my = Math.abs(h - tall) / 2;
      return { zoom, x: clamp(n.x, -mx, mx), y: clamp(n.y, -my, my) };
    });
  };
  const zoomBy = (factor: number) => change((p) => {
    const zoom = clamp(p.zoom * factor, showAll, MAX_ZOOM);
    const k = zoom / p.zoom;
    return { zoom, x: p.x * k, y: p.y * k };
  });
  const zoomRef = useRef(zoomBy);
  zoomRef.current = zoomBy;

  // Wheel and trackpad pinch need a non-passive listener to keep the page still.
  useEffect(() => {
    if (!frame) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); zoomRef.current(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002))); };
    frame.addEventListener("wheel", onWheel, { passive: false });
    return () => frame.removeEventListener("wheel", onWheel);
  }, [frame]);

  const onPointerMove = (e: React.PointerEvent) => {
    const map = pointers.current;
    const before = map.get(e.pointerId);
    if (!before || !frame) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...map].find(([id]) => id !== e.pointerId)?.[1];
    map.set(e.pointerId, now);
    const width = frame.querySelector(".cs-crop-frame")!.getBoundingClientRect().width;
    const share = other ? 0.5 : 1;
    change((p) => ({ ...p, x: p.x + ((now.x - before.x) / width) * share, y: p.y + ((now.y - before.y) / width) * share }));
    if (other) zoomBy(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)));
  };
  const release = (e: React.PointerEvent) => { pointers.current.delete(e.pointerId); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.05 : 0.01;
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (move[e.key]) { e.preventDefault(); change((p) => ({ ...p, x: p.x + move[e.key][0], y: p.y + move[e.key][1] })); }
    else if (e.key === "+" || e.key === "=") zoomBy(1.1);
    else if (e.key === "-") zoomBy(1 / 1.1);
  };

  const save = async () => {
    if (!img) return;
    setSaving(true);
    try { onSave(await render(img, slot, place, fill, file)); }
    catch { setFailed(true); }
    setSaving(false);
  };

  const m = img ? measure(img, ratio, place.zoom) : null;
  const hasSpace = Boolean(m && (m.w < 0.999 || m.h < m.tall * 0.999));
  const soft = Boolean(img && m && img.naturalWidth / m.w < spec.width * 0.75);
  const picture = img && m ? {
    width: `${m.w * 100}%`,
    height: `${(m.h / m.tall) * 100}%`,
    left: `${(0.5 + place.x - m.w / 2) * 100}%`,
    top: `${((m.tall / 2 + place.y - m.h / 2) / m.tall) * 100}%`,
  } : undefined;
  // The slider moves in even steps of scale, so it feels the same at every size.
  const slider = img ? (Math.log(place.zoom / showAll) / Math.log(MAX_ZOOM / showAll)) * 100 : 0;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="cs-crop" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="cs-crop-title">{followUp ? `Now your ${label}` : `Position your ${label}`}</DialogTitle>
          <DialogDescription className="cs-crop-lead">{followUp ? "Same image, different shape. Drag it into place, or skip and add another one." : "Drag the image to move it. What's inside the frame is your ad."}</DialogDescription>
        </DialogHeader>

        {failed ? <p className="cs-crop-failed" role="alert">This image couldn't be opened. Export it as a PNG or JPG and try again.</p> : (
          <div ref={setFrame} className={`cs-crop-area cs-crop-${slot}`} tabIndex={0} role="group" aria-label={`Image position for your ${label}. Arrow keys move it, plus and minus zoom.`}
            onKeyDown={onKeyDown}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
            onPointerMove={onPointerMove} onPointerUp={release} onPointerCancel={release}>
            {img && picture ? (
              <div className="cs-crop-frame" style={{ aspectRatio: `${spec.width} / ${spec.height}` }}>
                <img src={img.src} alt="" draggable={false} style={picture} className="cs-crop-ghost" />
                <div className="cs-crop-clip" style={{ background: fill }}><img src={img.src} alt="" draggable={false} style={picture} /></div>
              </div>
            ) : <Loader2 className="animate-spin" />}
          </div>
        )}

        {img && !failed && (
          <div className="cs-crop-tools">
            <div className="cs-crop-zoom">
              <button type="button" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out"><ZoomOut size={18} /></button>
              <input type="range" min={0} max={100} step={0.5} value={slider} aria-label="Zoom"
                onChange={(e) => { const zoom = showAll * Math.pow(MAX_ZOOM / showAll, Number(e.target.value) / 100); change((p) => ({ zoom, x: p.x * (zoom / p.zoom), y: p.y * (zoom / p.zoom) })); }} />
              <button type="button" onClick={() => zoomBy(1.2)} aria-label="Zoom in"><ZoomIn size={18} /></button>
            </div>
            <div className="cs-crop-fit">
              <button type="button" aria-pressed={Math.abs(place.zoom - 1) < 0.005} onClick={() => change(() => ({ zoom: 1, x: 0, y: 0 }))}>Fill frame</button>
              <button type="button" aria-pressed={Math.abs(place.zoom - showAll) < 0.005} onClick={() => change(() => ({ zoom: showAll, x: 0, y: 0 }))}>Show whole image</button>
            </div>
          </div>
        )}
        {hasSpace && !failed && (
          <div className="cs-crop-fill" role="group" aria-label="Background colour">
            <span>Background</span>
            {[{ c: match, n: "Match image" }, { c: "#ffffff", n: "White" }, { c: "#0d0d0d", n: "Black" }].map((o, i) => <button type="button" key={i} title={o.n} aria-label={o.n} aria-pressed={fill === o.c} onClick={() => setFill(o.c)} style={{ background: o.c }} />)}
            <label title="Pick a colour"><input type="color" value={fill} onChange={(e) => setFill(e.target.value)} aria-label="Pick a colour" /></label>
          </div>
        )}
        {soft && !failed && <p className="cs-crop-soft">This may look blurry at full size. Zoom out, or use a larger image.</p>}

        <div className="cs-crop-actions">
          <button type="button" className="cs-crop-cancel" onClick={onClose}>{followUp ? "Skip for now" : "Cancel"}</button>
          <button type="button" className="cs-crop-save" onClick={() => void save()} disabled={!img || saving || failed}>{saving && <Loader2 className="animate-spin" size={16} />}Use as {label}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
