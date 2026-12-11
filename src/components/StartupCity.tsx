import type { BufferGeometry, NormalBufferAttributes } from "three";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Minus, Plus, RotateCcw, Rotate3D } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StartupFavicon } from "@/components/StartupFavicon";
import { startupLogoSources } from "@/lib/startup-logo-sources";
import type { StartupCard, NetworkStats } from "@/lib/network-dashboard.functions";

const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export default function StartupCity({ startups, stats }: { startups: StartupCard[]; stats: NetworkStats }) {
  const mount = useRef<HTMLDivElement>(null);
  const actions = useRef<{ zoom: (factor: number) => void; reset: () => void; focus: (id: string) => void } | null>(null);
  const rotating = useRef(false);
  const [rotate, setRotate] = useState(false);
  const [selected, setSelected] = useState<StartupCard | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};
    async function create() {
      const [T, { OrbitControls }, { mergeGeometries }] = await Promise.all([
        import("three"), import("three/addons/controls/OrbitControls.js"), import("three/addons/utils/BufferGeometryUtils.js"),
      ]);
      if (disposed || !host) return;
      const css = getComputedStyle(host);
      const color = (name: string) => css.getPropertyValue(`--city-${name}`).trim();
      const scene = new T.Scene();
      scene.background = new T.Color(color("sky"));
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      host.appendChild(renderer.domElement);
      const camera = new T.PerspectiveCamera(38, 1, .1, 300);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minPolarAngle = .32;
      controls.maxPolarAngle = Math.PI / 2.25;
      controls.minDistance = 9;
      controls.maxDistance = 110;
      controls.autoRotateSpeed = .45;
      const columns = Math.ceil(Math.sqrt(startups.length));
      const extent = Math.max(columns * 3.5, 14);
      const distance = extent * 1.25;
      const home = () => { camera.position.set(distance, distance * .8, distance); controls.target.set(0, 1, 0); controls.update(); };
      home();
      scene.add(new T.HemisphereLight(color("light"), color("shadow"), 2.4));
      const sun = new T.DirectionalLight(color("light"), 3);
      sun.position.set(-15, 30, 20); scene.add(sun);
      const staticParts: BufferGeometry<NormalBufferAttributes>[] = [];
      const addGeometry = (geometry: BufferGeometry<NormalBufferAttributes>, x: number, y: number, z: number, shade: string) => {
        const g = geometry.toNonIndexed(); geometry.dispose();
        g.translate(x, y, z);
        const c = new T.Color(shade);
        const values = new Float32Array(g.getAttribute("position").count * 3);
        for (let i = 0; i < values.length; i += 3) { values[i] = c.r; values[i + 1] = c.g; values[i + 2] = c.b; }
        g.setAttribute("color", new T.BufferAttribute(values, 3)); staticParts.push(g);
      };
      const box = (x: number, y: number, z: number, w: number, h: number, d: number, shade: string) => addGeometry(new T.BoxGeometry(w, h, d), x, y, z, shade);
      box(0, -.3, 0, extent + 7, .6, extent + 7, color("base"));
      box(0, .015, 0, extent + 6, .03, extent + 6, color("road"));
      // Broad avenues divide small, individually planted city blocks.
      const positions = new Map<string, InstanceType<typeof T.Vector3>>();
      const targets: InstanceType<typeof T.Object3D>[] = [];
      const textures: InstanceType<typeof T.Texture>[] = [];
      const facadeCanvas = document.createElement("canvas"); facadeCanvas.width = 128; facadeCanvas.height = 256;
      const ctx = facadeCanvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = color("facade"); ctx.fillRect(0, 0, 128, 256);
        for (let row = 0; row < 12; row++) for (let col = 0; col < 5; col++) {
          ctx.fillStyle = (row + col) % 5 === 0 ? color("window-lit") : color("window");
          ctx.fillRect(8 + col * 24, 8 + row * 21, 14, 13);
        }
      }
      const facadeTexture = new T.CanvasTexture(facadeCanvas); facadeTexture.colorSpace = T.SRGBColorSpace; textures.push(facadeTexture);
      const facade = new T.MeshStandardMaterial({ map: facadeTexture, roughness: .45, metalness: .15 });
      const colors = ["tower", "rose", "mint", "pearl"];
      startups.forEach((startup, i) => {
        const col = i % columns, row = Math.floor(i / columns);
        const x = (col - (columns - 1) / 2) * 3.5;
        const z = (row - (columns - 1) / 2) * 3.5;
        const hash = [...startup.id].reduce((n, ch) => n + ch.charCodeAt(0), 0);
        const height = 2.3 + (hash % 9) * .37;
        const shade = color(colors[i % colors.length] ?? "tower");
        box(x, .08, z, 2.8, .15, 2.8, color("sidewalk"));
        const building = new T.Mesh(new T.BoxGeometry(1.6, height, 1.6), facade);
        building.position.set(x, height / 2 + .16, z); building.userData['id'] = startup.id; targets.push(building); scene.add(building);
        box(x, height + .22, z, 1.8, .16, 1.8, shade);
        box(x, height + .5, z, 1.15, .45, 1.15, shade);
        if (i % 4 === 0) box(x, height + 1.05, z, .08, .7, .08, color("tower"));
        box(x - 1, .25, z + .95, .08, .4, .08, color("trunk"));
        addGeometry(new T.IcosahedronGeometry(.35, 1), x - 1, .65, z + .95, color("leaf"));
        positions.set(startup.id, new T.Vector3(x, height / 2, z));
        const logoCanvas = document.createElement("canvas"); logoCanvas.width = 128; logoCanvas.height = 128;
        const logoCtx = logoCanvas.getContext("2d");
        if (!logoCtx) return;
        const paint = (image?: HTMLImageElement) => {
          logoCtx.clearRect(0, 0, 128, 128); logoCtx.fillStyle = color("light"); logoCtx.beginPath(); logoCtx.roundRect(4, 4, 120, 120, 22); logoCtx.fill();
          if (image) logoCtx.drawImage(image, 16, 16, 96, 96);
          else { logoCtx.fillStyle = shade; logoCtx.font = "bold 70px sans-serif"; logoCtx.textAlign = "center"; logoCtx.fillText(startup.name.charAt(0).toUpperCase(), 64, 89); }
        };
        paint();
        const texture = new T.CanvasTexture(logoCanvas); texture.colorSpace = T.SRGBColorSpace; textures.push(texture);
        const logo = new T.Sprite(new T.SpriteMaterial({ map: texture, depthTest: true }));
        logo.position.set(x, height + 1.3, z); logo.scale.set(1.15, 1.15, 1); logo.userData['id'] = startup.id; scene.add(logo); targets.push(logo);
        const sources = startupLogoSources(startup.website_url, startup.logo_url);
        let attempt = 0;
        const load = () => {
          const src = sources[attempt++]; if (!src || disposed) return;
          const image = new Image(); image.crossOrigin = "anonymous";
          image.onload = () => { if (!disposed) { paint(image); texture.needsUpdate = true; } };
          image.onerror = load; image.src = src;
        }; load();
      });
      // Linear boulevard markings and a planted edge, not floating decorations.
      for (let i = -columns; i <= columns; i++) {
        box(i * 1.5, .045, -extent / 2 - 1.5, .6, .02, .08, color("marking"));
        box(-extent / 2 - 1.5, .045, i * 1.5, .08, .02, .6, color("marking"));
      }
      box(0, .08, extent / 2 + 2, extent + 3, .16, 1.1, color("park"));
      for (let i = -columns; i <= columns; i += 2) {
        box(i * 1.5, .5, extent / 2 + 2, .1, .8, .1, color("trunk"));
        addGeometry(new T.IcosahedronGeometry(.6, 1), i * 1.5, 1.2, extent / 2 + 2, color("leaf"));
      }
      const merged = mergeGeometries(staticParts);
      staticParts.forEach(g => g.dispose());
      if (merged) scene.add(new T.Mesh(merged, new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 })));
      actions.current = {
        zoom: factor => { camera.position.sub(controls.target).multiplyScalar(factor).add(controls.target); controls.update(); },
        reset: home,
        focus: id => { const p = positions.get(id); if (!p) return; controls.target.copy(p); camera.position.copy(p).add(new T.Vector3(8, 8, 10)); controls.update(); },
      };
      const raycaster = new T.Raycaster(); const pointer = new T.Vector2();
      let down = { x: 0, y: 0 };
      const onDown = (event: PointerEvent) => { down = { x: event.clientX, y: event.clientY }; };
      const onUp = (event: PointerEvent) => {
        if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
        const r = renderer.domElement.getBoundingClientRect();
        pointer.set((event.clientX - r.left) / r.width * 2 - 1, -(event.clientY - r.top) / r.height * 2 + 1);
        raycaster.setFromCamera(pointer, camera);
        const id = raycaster.intersectObjects(targets)[0]?.object.userData['id'];
        if (typeof id === "string") setSelected(startups.find(s => s.id === id) ?? null);
      };
      renderer.domElement.addEventListener("pointerdown", onDown); renderer.domElement.addEventListener("pointerup", onUp);
      const resize = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (w < 600) { camera.position.set(distance * 1.75, distance * 1.65, distance * 1.75); } }); resize.observe(host);
      let visible = true;
      const observer = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? false; }); observer.observe(host);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      renderer.setAnimationLoop(() => { if (!visible) return; controls.autoRotate = rotating.current && !reduced.matches; controls.update(); renderer.render(scene, camera); host.dataset['sceneReady'] = 'true'; });
      cleanup = () => {
        renderer.setAnimationLoop(null); resize.disconnect(); observer.disconnect(); controls.dispose();
        renderer.domElement.removeEventListener("pointerdown", onDown); renderer.domElement.removeEventListener("pointerup", onUp);
        scene.traverse(object => { if (object instanceof T.Mesh || object instanceof T.Sprite) { if (object instanceof T.Mesh) object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(m => m.dispose()); } });
        textures.forEach(t => t.dispose()); renderer.dispose(); renderer.domElement.remove(); actions.current = null;
      };
    }
    create().catch(() => { if (!disposed) { cleanup(); setFailed(true); } });
    return () => { disposed = true; cleanup(); };
  }, [startups]);

  return <section className="startup-city" aria-label="Startup City">
    <div className="city-heading"><div><span className="city-eyebrow">THE VERIFIED NEIGHBORHOOD</span><h1>Startup City<span>.</span></h1></div><div className="city-metrics"><div><strong>{startups.length}</strong><span>Startups</span></div><div><strong>{compact(stats.totalImpressions)}</strong><span>Impressions</span></div><div><strong>{compact(stats.totalClicks)}</strong><span>Clicks</span></div></div></div>
    <div className="city-stage" ref={mount} role="img" aria-label={`3D city with ${startups.length} verified startup buildings`}>
      {failed && <div className="city-fallback">{startups.map(s => <Link key={s.id} to="/startup/$slug" params={{ slug: s.slug ?? s.id }}><StartupFavicon url={s.website_url} logoUrl={s.logo_url} name={s.name} size={32} /><span>{s.name}</span></Link>)}</div>}
    </div>
    <div className="city-toolbar">
      <Select value={selected?.id ?? "city"} onValueChange={id => { setSelected(startups.find(s => s.id === id) ?? null); if (id === "city") actions.current?.reset(); else actions.current?.focus(id); }}><SelectTrigger className="city-picker" aria-label="Find a startup building"><SelectValue placeholder="Whole city" /></SelectTrigger><SelectContent><SelectItem value="city">Whole city</SelectItem>{startups.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
      <div className="city-tools"><Button variant="ghost" size="icon" title="Rotate city" aria-label="Rotate city" aria-pressed={rotate} onClick={() => { rotating.current = !rotate; setRotate(!rotate); }}><Rotate3D /></Button><Button variant="ghost" size="icon" title="Zoom in" aria-label="Zoom in" onClick={() => actions.current?.zoom(.82)}><Plus /></Button><Button variant="ghost" size="icon" title="Zoom out" aria-label="Zoom out" onClick={() => actions.current?.zoom(1.22)}><Minus /></Button><Button variant="ghost" size="icon" title="Reset city view" aria-label="Reset city view" onClick={() => { actions.current?.reset(); setSelected(null); }}><RotateCcw /></Button></div>
      <Button asChild variant="link" className="city-join"><Link to="/apply">Join the city <ArrowUpRight /></Link></Button>
    </div>
    {selected && <div className="city-selected"><StartupFavicon url={selected.website_url} logoUrl={selected.logo_url} name={selected.name} size={36} /><div><strong>{selected.name}</strong><span>{compact(selected.impressions)} impressions · {compact(selected.clicks)} clicks</span></div>{selected.slug && <Button asChild variant="outline" size="sm"><Link to="/startup/$slug" params={{ slug: selected.slug }}>View startup <ArrowUpRight /></Link></Button>}</div>}
  </section>;
}
