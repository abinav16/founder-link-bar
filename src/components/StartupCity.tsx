import type { BufferGeometry, NormalBufferAttributes } from "three";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Minus, Plus, RotateCcw, Rotate3D } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StartupFavicon } from "@/components/StartupFavicon";

import type { StartupCard, NetworkStats } from "@/lib/network-dashboard.functions";

const compact = (n: number) => Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);

export default function StartupCity({ startups, stats }: { startups: StartupCard[]; stats: NetworkStats }) {
  const mount = useRef<HTMLDivElement>(null);
  const actions = useRef<{ zoom: (factor: number) => void; reset: () => void; focus: (id: string) => void } | null>(null);
  const rotating = useRef(false);
  const labels = useRef(new Map<string, HTMLButtonElement>());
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
      scene.background = new T.Color(color("water"));
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = T.SRGBColorSpace;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.5;
      host.appendChild(renderer.domElement);
      const camera = new T.PerspectiveCamera(38, 1, .1, 300);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.enablePan = false;
      controls.minPolarAngle = .65;
      controls.maxPolarAngle = 1.4;
      controls.minDistance = 9;
      controls.maxDistance = 170;
      controls.zoomToCursor = true; controls.zoomSpeed = .45;
      controls.autoRotateSpeed = .45;
      const columns = Math.ceil(Math.sqrt(startups.length));
      const extent = Math.max(columns * 5.2, 14);
      const radius = extent * .56;
      const distance = extent * .96;
      const home = () => { camera.position.set(distance, distance * .7, distance); controls.target.set(0, 2, 0); controls.update(); };
      home();
      scene.add(new T.HemisphereLight(color("light"), color("shadow"), 1.9));
      const sun = new T.DirectionalLight(color("light"), 3.4);
      sun.position.set(-25, 45, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -extent; sun.shadow.camera.right = extent; sun.shadow.camera.top = extent; sun.shadow.camera.bottom = -extent; sun.shadow.camera.far = 150; sun.shadow.bias = -.0005; scene.add(sun);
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
      // A landscaped waterfront peninsula replaces the rectangular display slab.
      const land = new T.Shape();
      for (let i = 0; i <= 100; i++) {
        const angle = i / 100 * Math.PI * 2;
        const r = radius + 3 + Math.sin(angle * 3) * 1.7 + Math.cos(angle * 5) * 1.1;
        const x = Math.cos(angle) * r * 1.12, z = Math.sin(angle) * r;
        if (i === 0) land.moveTo(x, z); else land.lineTo(x, z);
      }
      const terrain = new T.Mesh(new T.ShapeGeometry(land), new T.MeshStandardMaterial({ color: color("park"), roughness: .9 }));
      terrain.rotation.x = -Math.PI / 2; terrain.position.y = .05; terrain.receiveShadow = true; scene.add(terrain);
      const water = new T.Mesh(new T.PlaneGeometry(350, 350), new T.MeshStandardMaterial({ color: color("water"), roughness: .32, metalness: .18 }));
      water.rotation.x = -Math.PI / 2; water.position.y = -.12; scene.add(water);
      const roadPath = new T.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => {
        const a = i / 80 * Math.PI * 2;
        return new T.Vector3(Math.cos(a) * (radius - 2) * 1.06, .12, Math.sin(a) * (radius - 2));
      }), true);
      const boulevard = new T.Mesh(new T.TubeGeometry(roadPath, 120, .7, 4, true), new T.MeshStandardMaterial({ color: color("road"), roughness: .9 }));
      boulevard.scale.y = .03; boulevard.position.y = .1; boulevard.receiveShadow = true; scene.add(boulevard);
      // Central civic gardens with a fountain and radial walkways.
      addGeometry(new T.CylinderGeometry(4, 4, .14, 40), 0, .12, 0, color("sidewalk"));
      addGeometry(new T.CylinderGeometry(2.5, 2.7, .35, 40), 0, .32, 0, color("pearl"));
      addGeometry(new T.CylinderGeometry(2.3, 2.3, .1, 40), 0, .54, 0, color("water"));
      addGeometry(new T.CylinderGeometry(.25, .45, 1.2, 12), 0, 1, 0, color("pearl"));
      const positions = new Map<string, InstanceType<typeof T.Vector3>>();
      const signs = new Map<string, InstanceType<typeof T.Vector3>>();
      const targets: InstanceType<typeof T.Object3D>[] = [];
      const textures: InstanceType<typeof T.Texture>[] = [];
      const facadeCanvas = document.createElement("canvas"); facadeCanvas.width = 256; facadeCanvas.height = 512;
      const ctx = facadeCanvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = color("facade"); ctx.fillRect(0, 0, 256, 512);
        for (let row = 0; row < 24; row++) for (let col = 0; col < 10; col++) {
          const gradient = ctx.createLinearGradient(0, row * 21, 0, row * 21 + 18);
          gradient.addColorStop(0, color((row * 7 + col * 3) % 11 < 2 ? "window-lit" : "window"));
          gradient.addColorStop(1, color("glass-dark")); ctx.fillStyle = gradient;
          ctx.fillRect(3 + col * 25, 3 + row * 21, 21, 17);
        }
      }
      const facadeTexture = new T.CanvasTexture(facadeCanvas); facadeTexture.colorSpace = T.SRGBColorSpace; textures.push(facadeTexture);
      const facade = new T.MeshStandardMaterial({ map: facadeTexture, roughness: .45, metalness: .12 });
      const colors = ["coral", "teal", "gold", "blue", "lilac", "mint", "rose", "pearl"];
      startups.forEach((startup, i) => {
        const hash = [...startup.id].reduce((n, ch) => ((n * 31 + ch.charCodeAt(0)) >>> 0), 7);
        const ring = i < 15 ? 0 : i < 40 ? 1 : 2;
        const start = ring === 0 ? 0 : ring === 1 ? 15 : 40;
        const count = ring === 0 ? Math.min(15, startups.length) : ring === 1 ? Math.min(25, startups.length - 15) : startups.length - 40;
        const angle = (i - start) / Math.max(count, 1) * Math.PI * 2 + ring * .35;
        const r = 8 + ring * 7 + ((hash % 101) / 101 - .5) * 2;
        const x = Math.cos(angle) * r * 1.08;
        const z = Math.sin(angle) * r;
        const height = 3.5 + (hash % 10) * .55;
        const width = 1.9 + ((hash >>> 4) % 4) * .2;
        const shade = color(colors[i % colors.length] ?? "tower");
        const material = facade.clone(); material.color.set(shade);
        const style = i % 7;
        const bodyGeometry = style === 1 ? new T.CylinderGeometry(width * .6, width * .7, height, 24)
          : style === 4 ? new T.CylinderGeometry(.15, width * .75, height, 4)
          : new T.BoxGeometry(width, height, width);
        const building = new T.Mesh(bodyGeometry, material);
        building.position.set(x, height / 2 + .24, z); building.castShadow = true; building.receiveShadow = true;
        building.userData['id'] = startup.id; targets.push(building); scene.add(building);
        addGeometry(new T.CylinderGeometry(2, 2.1, .16, 16), x, .14, z, color("sidewalk"));
        box(x, .6, z, width + .3, .6, width + .3, shade);
        if (style === 0) { // Colorful Art Deco setbacks and a gilded spire.
          for (let tier = 0; tier < 3; tier++) box(x, height + .25 + tier * .4, z, width * (1 - tier * .22), .4, width * (1 - tier * .22), shade);
          addGeometry(new T.ConeGeometry(.25, 1.3, 8), x, height + 1.8, z, color("gold"));
        } else if (style === 1) { // Rounded tower and copper dome.
          addGeometry(new T.SphereGeometry(width * .62, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), x, height + .24, z, shade);
          for (let floor = 1; floor < 5; floor++) addGeometry(new T.CylinderGeometry(width * .64, width * .64, .12, 24), x, height * floor / 5, z, color("pearl"));
        } else if (style === 2) { // Terraced garden tower with planted balconies.
          for (let tier = 0; tier < 4; tier++) {
            box(x + tier * .15, height + tier * .45, z, width - tier * .35, .5, width - tier * .35, shade);
            box(x + tier * .15, height + tier * .45 + .28, z, width - tier * .35, .07, width - tier * .35, color("leaf"));
          }
        } else if (style === 3) { // Twin-wing boutique headquarters, bridged at the roof.
          box(x + width * .6, height * .38, z, width * .4, height * .75, width, shade);
          box(x + width * .25, height * .7, z, width * 1.5, .4, width * .5, color("pearl"));
          for (let floor = 1; floor < 6; floor++) box(x, height * floor / 6, z, width + .25, .13, width + .25, shade);
        } else if (style === 4) { // Faceted pyramidal landmark.
          addGeometry(new T.ConeGeometry(.2, .8, 4), x, height + .6, z, color("gold"));
        } else if (style === 5) { // Bright ribbed tower with sculptural pitched roof.
          for (let rib = -2; rib <= 2; rib++) box(x + rib * width / 5, height / 2, z + width / 2 + .03, .1, height, .12, shade);
          addGeometry(new T.CylinderGeometry(0, width * .82, 1.3, 4), x, height + .85, z, shade);
        } else { // Stepped low-rise pavilion with a rooftop greenhouse.
          box(x, height + .4, z, width * .8, .7, width * .8, color("mint"));
          addGeometry(new T.SphereGeometry(width * .45, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), x, height + .75, z, color("teal"));
          for (let floor = 1; floor < 4; floor++) box(x, height * floor / 4, z, width + .18, .12, width + .18, color("pearl"));
        }
        box(x - 1.45, .45, z + 1.2, .08, .6, .08, color("trunk"));
        addGeometry(new T.IcosahedronGeometry(.48, 2), x - 1.45, 1, z + 1.2, color("leaf"));
        box(x + 1.4, .55, z + 1.2, .045, 1, .045, color("tower"));
        box(x + 1.4, 1.05, z + 1.2, .18, .08, .18, color("window-lit"));
        positions.set(startup.id, new T.Vector3(x, height / 2, z));
        signs.set(startup.id, new T.Vector3(x, height + 1.8, z));
      });
      // Curving shoreline, varied groves and paths make a living city, not a table.
      for (let i = 0; i < 95; i++) {
        const angle = i / 95 * Math.PI * 2;
        const r = radius + .2 + Math.sin(angle * 3) * 1.2;
        const x = Math.cos(angle) * r * 1.08, z = Math.sin(angle) * r;
        box(x, .55, z, .09, 1, .09, color("trunk"));
        addGeometry(new T.IcosahedronGeometry(.55 + i % 3 * .12, 2), x, 1.3, z, color(i % 4 === 0 ? "mint" : "leaf"));
      }
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2;
        addGeometry(new T.IcosahedronGeometry(.5, 2), Math.cos(a) * 5.2, .6, Math.sin(a) * 5.2, color("leaf"));
      }
      const merged = mergeGeometries(staticParts);
      staticParts.forEach(g => g.dispose());
      if (merged) { const streets = new T.Mesh(merged, new T.MeshStandardMaterial({ vertexColors: true, roughness: .75 })); streets.receiveShadow = true; streets.castShadow = true; scene.add(streets); }
      // Six broad paths connect the inner garden to the waterfront promenade.
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        const path = new T.Mesh(new T.PlaneGeometry(1, radius - 4), new T.MeshStandardMaterial({ color: color("sidewalk"), roughness: 1 }));
        path.rotation.set(-Math.PI / 2, 0, a); path.position.set(Math.sin(a) * (radius / 2 + 2), .08, Math.cos(a) * (radius / 2 + 2)); path.receiveShadow = true; scene.add(path);
      }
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
      const resize = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (w < 600) { camera.position.set(distance * 1.7, distance * 1.3, distance * 1.7); } }); resize.observe(host);
      let visible = true;
      const observer = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? false; }); observer.observe(host);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      renderer.setAnimationLoop(() => { if (!visible) return; controls.autoRotate = rotating.current && !reduced.matches; controls.update(); renderer.render(scene, camera);
        signs.forEach((position, id) => {
          const label = labels.current.get(id); if (!label) return;
          const projected = position.clone().project(camera);
          const inView = projected.z < 1 && Math.abs(projected.x) < 1 && Math.abs(projected.y) < 1;
          label.style.display = inView ? "flex" : "none";
          const scale = Math.min(1, Math.max(.55, 24 / camera.position.distanceTo(position)));
          label.style.transform = `translate(${(projected.x + 1) * host.clientWidth / 2}px, ${(-projected.y + 1) * host.clientHeight / 2}px) translate(-50%, -100%) scale(${scale})`;
          label.style.zIndex = String(Math.round((1 - projected.z) * 10000));
        });
        host.dataset['sceneReady'] = 'true'; });
      cleanup = () => {
        renderer.setAnimationLoop(null); resize.disconnect(); observer.disconnect(); controls.dispose();
        renderer.domElement.removeEventListener("pointerdown", onDown); renderer.domElement.removeEventListener("pointerup", onUp);
        scene.traverse(object => { if (object instanceof T.Mesh || object instanceof T.Sprite) { if (object instanceof T.Mesh) object.geometry.dispose(); const materials = Array.isArray(object.material) ? object.material : [object.material]; materials.forEach(m => m.dispose()); } });
        facade.dispose(); textures.forEach(t => t.dispose()); renderer.dispose(); renderer.domElement.remove(); actions.current = null;
      };
    }
    create().catch(() => { if (!disposed) { cleanup(); setFailed(true); } });
    return () => { disposed = true; cleanup(); };
  }, [startups]);

  return <section className="startup-city" aria-label="Startup City">
    <div className="city-heading"><div><span className="city-eyebrow">THE VERIFIED NEIGHBORHOOD</span><h1>Startup City<span>.</span></h1></div><div className="city-metrics"><div><strong>{startups.length}</strong><span>Startups</span></div><div><strong>{compact(stats.totalImpressions)}</strong><span>Impressions</span></div><div><strong>{compact(stats.totalClicks)}</strong><span>Clicks</span></div></div></div>
    <div className="city-shell"><div className="city-stage" ref={mount} role="img" aria-label={`3D city with ${startups.length} verified startup buildings`}>
      {failed && <div className="city-fallback">{startups.map(s => <Link key={s.id} to="/startup/$slug" params={{ slug: s.slug ?? s.id }}><StartupFavicon url={s.website_url} logoUrl={s.logo_url} name={s.name} size={32} /><span>{s.name}</span></Link>)}</div>}
    </div>
    <div className="city-signs">{startups.map(s => <Button key={s.id} variant="ghost" className="city-sign" aria-label={`Explore ${s.name} building`} title={s.name} ref={el => { if (el) labels.current.set(s.id, el); else labels.current.delete(s.id); }} onClick={() => { setSelected(s); actions.current?.focus(s.id); }}><StartupFavicon url={s.website_url} logoUrl={s.logo_url} name={s.name} size={32} /><span>{s.name}</span></Button>)}</div>
    <div className="city-toolbar">
      <Select value={selected?.id ?? "city"} onValueChange={id => { setSelected(startups.find(s => s.id === id) ?? null); if (id === "city") actions.current?.reset(); else actions.current?.focus(id); }}><SelectTrigger className="city-picker" aria-label="Find a startup building"><SelectValue placeholder="Whole city" /></SelectTrigger><SelectContent><SelectItem value="city">Whole city</SelectItem>{startups.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
      <div className="city-tools"><Button variant="ghost" size="icon" title="Rotate city" aria-label="Rotate city" aria-pressed={rotate} onClick={() => { rotating.current = !rotate; setRotate(!rotate); }}><Rotate3D /></Button><Button variant="ghost" size="icon" title="Zoom in" aria-label="Zoom in" onClick={() => actions.current?.zoom(.82)}><Plus /></Button><Button variant="ghost" size="icon" title="Zoom out" aria-label="Zoom out" onClick={() => actions.current?.zoom(1.22)}><Minus /></Button><Button variant="ghost" size="icon" title="Reset city view" aria-label="Reset city view" onClick={() => { actions.current?.reset(); setSelected(null); }}><RotateCcw /></Button></div>
      <Button asChild variant="link" className="city-join"><Link to="/apply">Join the city <ArrowUpRight /></Link></Button>
    </div>
    </div>
    {selected && <div className="city-selected"><StartupFavicon url={selected.website_url} logoUrl={selected.logo_url} name={selected.name} size={36} /><div><strong>{selected.name}</strong><span>{compact(selected.impressions)} impressions · {compact(selected.clicks)} clicks</span></div>{selected.slug && <Button asChild variant="outline" size="sm"><Link to="/startup/$slug" params={{ slug: selected.slug }}>View startup <ArrowUpRight /></Link></Button>}</div>}
  </section>;
}
