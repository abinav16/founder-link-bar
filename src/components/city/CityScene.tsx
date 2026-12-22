import { memo, useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, OrbitControls } from "@react-three/drei";
import { EffectComposer, N8AO, SMAA } from "@react-three/postprocessing";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { StartupFavicon } from "@/components/StartupFavicon";
import { isChristmasSeason } from "@/components/ChristmasTouch";

/** The fields the scene needs from a StartupBAR startup. */
export type CityStartup = {
  id: string;
  name: string;
  website_url: string | null;
  logo_url: string | null;
  description?: string | null;
  impressions?: number;
  /** Funds the network instead of showing the bar: wears gold, sits right behind the front row. */
  supporter?: boolean;
};
type Startup = CityStartup;

// ---------------------------------------------------------------------------
// "Clay city": a white architectural model. Every active startup is a rounded
// pill tower wearing a black StartupBar bar with its name, standing in a
// curved amphitheatre around a pill-shaped reflecting pool.
// ---------------------------------------------------------------------------
// December turns the city wintry: snowy ground, pines, lights and a tree.
const XMAS = isChristmasSeason();
const HAZE = XMAS ? "#eef2f6" : "#f3f2ef";
const GROUND = XMAS ? "#f9fbfd" : "#eceae5";
const PATH = XMAS ? "#e9eef4" : "#e2dfd8";
const CLAY = ["#f6f5f2", "#efede8", "#e9e6e0", "#f2efe9", "#e4e1da"];
const TINTS = ["#dfe3d8", "#e8e0d3", "#dde2e4"];

/** Stable 0..1 number from a string. */
function hash01(s: string, salt = 0) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Shapes and materials
// ---------------------------------------------------------------------------
/** Stadium (pill) outline, `len` = straight part along x, `r` = end radius. */
function pill(len: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-len / 2, -r);
  s.lineTo(len / 2, -r);
  s.absarc(len / 2, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-len / 2, r);
  s.absarc(-len / 2, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  return s;
}
/** Upright extruded pill, base on y = 0. */
function pillBlock(len: number, r: number, h: number, bevel = 0.22) {
  const b = Math.min(bevel, h / 3);
  const g = new THREE.ExtrudeGeometry(pill(len, r), { depth: Math.max(0.01, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 24 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, b, 0);
  return g;
}

/** Faint floor lines so towers read at architectural scale. */
const floorLines = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, 8, 64);
  g.fillStyle = "rgba(0,0,0,0.07)";
  g.fillRect(0, 61, 8, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 1 / 1.35);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const CLAY_TOWER = new THREE.MeshStandardMaterial({ color: "#f7f6f3", roughness: 0.92, map: floorLines });
const CLAY_DARK = new THREE.MeshStandardMaterial({ color: "#2a2a2a", roughness: 0.6, map: floorLines });
const BAR = new THREE.MeshPhysicalMaterial({ color: "#0d0d0d", roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
const BAR_ON = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.3, clearcoat: 1 });
const GOLD = new THREE.MeshPhysicalMaterial({ color: "#eeb73c", roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.2 });
const POOL = new THREE.MeshStandardMaterial({ color: "#030303", roughness: 0.55, metalness: 0, envMapIntensity: 0.1 });
const GLASS = new THREE.MeshPhysicalMaterial({ color: "#1a1a1a", roughness: 0.1, clearcoat: 1 });

/** Logo for a startup, served same-origin so WebGL can draw it. */
export const cityLogoUrl = (id: string) => `/api/public/city-logo?id=${encodeURIComponent(id)}`;

// Name plate on the bar: white type on black, logo when its host allows it.
function useSign(s: Startup, selected: boolean) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    const W = 1024;
    const H = 256;
    const bg = selected ? "#ffffff" : "#0d0d0d";
    const fg = s.supporter || selected ? "#0d0d0d" : "#ffffff";
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const paint = (img?: HTMLImageElement) => {
      g.clearRect(0, 0, W, H);
      g.fillStyle = bg;
      // Supporters' names sit straight on the gold band, so no plate shows.
      if (!s.supporter) g.fillRect(0, 0, W, H);
      let x = 48;
      if (img) {
        g.save();
        g.beginPath();
        g.roundRect(44, 44, 168, 168, 40);
        g.clip();
        g.fillStyle = "#ffffff";
        g.fillRect(44, 44, 168, 168);
        g.drawImage(img, 44, 44, 168, 168);
        g.restore();
        x = 240;
      }
      g.fillStyle = fg;
      g.textBaseline = "middle";
      let size = 128;
      const font = (px: number) => `700 ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      g.font = font(size);
      while (g.measureText(s.name).width > W - x - 48 && size > 60) {
        size -= 2;
        g.font = font(size);
      }
      const tw = g.measureText(s.name).width;
      g.fillText(s.name, img ? x : (W - tw) / 2, H / 2 + 6, W - x - 40);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex((old) => {
        old?.dispose();
        return t;
      });
    };
    paint();
    // Same-origin logo route: uploaded logo, else the site's favicon.
    const img = new Image();
    img.onload = () => paint(img);
    img.src = cityLogoUrl(s.id);
  }, [s, selected]);
  return tex;
}

// ---------------------------------------------------------------------------
// Layout: curved rows like an amphitheatre, each row a little taller than the
// one in front so every bar stays in view. Busiest startups sit front-centre.
// ---------------------------------------------------------------------------
const T_LEN = 3.4; // straight part of a tower's pill footprint
const T_R = 0.95; // end radius
const T_BEVEL = 0.22;
const T_OUT = T_R + T_BEVEL; // outer radius incl. rounding
const R0 = 22; // radius of the first row from the focal point
const ROW_GAP = 7.6;
const PITCH = 8.4; // spacing along a row
const SPAN = THREE.MathUtils.degToRad(52); // half-angle of each row

type Tower = { s: Startup; x: number; z: number; rotY: number; h: number; row: number };
type Layout = { towers: Tower[]; focal: THREE.Vector3; rows: number; outerR: number };

function layoutCity(startups: Startup[]): Layout {
  const slots: { row: number; a: number }[] = [];
  let row = 0;
  while (slots.length < startups.length) {
    const R = R0 + row * ROW_GAP;
    const n = Math.max(3, Math.floor((2 * SPAN * R) / PITCH));
    const step = (2 * SPAN) / n;
    // Stagger alternate rows so bars peek between the towers in front.
    const offset = row % 2 ? step / 4 : -step / 4;
    for (let k = 0; k < n; k++) {
      const a = -SPAN + step / 2 + k * step + offset;
      if (Math.abs(a) <= SPAN) slots.push({ row, a });
    }
    row++;
  }
  // Fill each row from the middle outwards; busiest startups get the best seats.
  slots.sort((p, q) => p.row - q.row || Math.abs(p.a) - Math.abs(q.a));
  const busiest = [...startups].sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0) || a.name.localeCompare(b.name));
  // The front row is earned by traffic; Supporters come next, so their gold towers are easy to spot.
  const front = busiest.slice(0, slots.filter((p) => p.row === 0).length);
  const behind = busiest.slice(front.length);
  const sorted = [...front, ...behind.filter((s) => s.supporter), ...behind.filter((s) => !s.supporter)];
  const maxImp = Math.max(1, ...sorted.map((s) => s.impressions ?? 0));
  const rows = Math.max(1, slots.length ? slots[Math.max(0, sorted.length - 1)]?.row + 1 : 1);
  const outerR = R0 + (rows - 1) * ROW_GAP;
  // Centre the composition: the rows' middle sits at the origin.
  const fz = (R0 + outerR) / 2 * Math.cos(SPAN / 3);
  const focal = new THREE.Vector3(0, 0, fz);
  const towers = sorted.map((s, i) => {
    const { row: r, a } = slots[i];
    const R = R0 + r * ROW_GAP;
    // Height follows views; Supporters always stand at full height for their row.
    const fame = s.supporter ? 1 : Math.log10(1 + (s.impressions ?? 0)) / Math.log10(1 + maxImp);
    return {
      s,
      x: focal.x + Math.sin(a) * R,
      z: focal.z - Math.cos(a) * R,
      rotY: -a,
      h: 4.6 + r * 1.25 + fame * 2.2 + hash01(s.id, 3) * 0.6,
      row: r,
    };
  });
  return { towers, focal, rows, outerR };
}

// ---------------------------------------------------------------------------
// A startup tower
// ---------------------------------------------------------------------------
const _tagPos = new THREE.Vector3();
/** Place a tower's name tag above it, but always whole inside the pill-shaped frame. */
function tagPosition(tag: HTMLElement | null, el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }) {
  _tagPos.setFromMatrixPosition(el.matrixWorld).project(camera);
  const x = (_tagPos.x + 1) * size.width / 2;
  const y = (1 - _tagPos.y) * size.height / 2;
  // The frame can be shorter than the canvas: its top is trimmed (see --city-keep).
  const frame = tag?.closest(".city-stage")?.clientHeight ?? size.height;
  const w = tag?.offsetWidth ?? 120;
  const h = tag?.offsetHeight ?? 34;
  const top = size.height - frame;
  const cy = Math.max(y, top + h / 2 + 12);
  // The frame's ends are round: the nearer the tag is to the top or bottom, the further in it must stay.
  const radius = frame / 2;
  const reach = Math.min(radius, Math.abs(cy - top - radius) + h / 2);
  const inset = radius - Math.sqrt(radius * radius - reach * reach) + w / 2 + 6;
  const cx = inset < size.width / 2 ? Math.min(Math.max(x, inset), size.width - inset) : size.width / 2;
  // Keep the little arrow over the tower when the tag has to shift sideways.
  const tip = Math.min(Math.max(x - cx, 16 - w / 2), w / 2 - 16);
  tag?.style.setProperty("--tip", `${Math.round(tip)}px`);
  return [cx, cy];
}

const TowerMesh = memo(function TowerMesh({
  t, selected, tagged, onSelect, onHover,
}: {
  t: Tower; selected: boolean; tagged: boolean;
  onSelect: (id: string) => void; onHover: (id: string | null) => void;
}) {
  const body = useMemo(() => pillBlock(T_LEN, T_R, t.h, T_BEVEL), [t.h]);
  const band = useMemo(() => pillBlock(T_LEN, T_OUT + 0.06, 1.45, 0.1), []);
  const base = useMemo(() => pillBlock(T_LEN + 1.2, T_OUT + 0.7, 0.16, 0.06), []);
  const roof = useMemo(() => (t.s.supporter ? pillBlock(T_LEN, T_OUT + 0.1, 0.42, 0.12) : null), [t.s.supporter]);
  useEffect(() => () => body.dispose(), [body]);
  const sign = useSign(t.s, selected);
  const tag = useRef<HTMLDivElement>(null);
  const barY = t.h - 2.25;
  return (
    <group position={[t.x, 0, t.z]} rotation={[0, t.rotY, 0]}>
      <group
        onClick={(e) => { e.stopPropagation(); onSelect(t.s.id); }}
        onPointerOver={(e) => { e.stopPropagation(); onHover(t.s.id); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { onHover(null); document.body.style.cursor = ""; }}
      >
        <mesh geometry={base} material={t.s.supporter ? GOLD : selected ? CLAY_DARK : CLAY_TOWER} receiveShadow castShadow />
        <mesh geometry={body} material={selected ? CLAY_DARK : CLAY_TOWER} castShadow receiveShadow />
        {/* The StartupBar bar, wrapped round the tower */}
        <mesh geometry={band} position={[0, barY, 0]} material={t.s.supporter ? GOLD : selected ? BAR_ON : BAR} castShadow />
        {roof && <mesh geometry={roof} position={[0, t.h - 0.2, 0]} material={GOLD} castShadow />}
        {sign && (
          <mesh position={[0, barY + 0.725, T_OUT + 0.21]}>
            <planeGeometry args={[T_LEN + 0.9, (T_LEN + 0.9) / 4]} />
            <meshBasicMaterial map={sign} toneMapped={false} transparent={Boolean(t.s.supporter)} />
          </mesh>
        )}
      </group>
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[T_LEN / 2 + 2.2, T_LEN / 2 + 2.45, 64]} />
          <meshBasicMaterial color="#0d0d0d" />
        </mesh>
      )}
      {tagged && (
        <Html position={[0, t.h + 2.6, 0]} center zIndexRange={[30, 0]} calculatePosition={(el, camera, size) => tagPosition(tag.current, el, camera, size)}>
          <div ref={tag} className={`city-tag${selected ? " city-tag--on" : ""}`}>
            <StartupFavicon url={t.s.website_url ?? ""} logoUrl={t.s.logo_url} name={t.s.name} size={t.s.description ? 34 : 24} />
            <span className="city-tag-text">
              <strong>{t.s.name}</strong>
              {t.s.supporter && <small>Supporter</small>}
              {t.s.description && <small>{t.s.description}</small>}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
});

// ---------------------------------------------------------------------------
// The rest of the model: pill pool, paths, clay town, trees, gliding pods
// ---------------------------------------------------------------------------
function useInstances(ref: React.RefObject<THREE.InstancedMesh | null>, mats: THREE.Matrix4[], colors?: THREE.Color[]) {
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    colors?.forEach((c, i) => m.setColorAt(i, c));
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [ref, mats, colors]);
}


// ---------------------------------------------------------------------------
// City stats painted on the pool like road markings: drawn stretched in depth
// so they read upright from the low starting camera.
// ---------------------------------------------------------------------------
export type CityStat = { value: string; label: string };
const POOL_TEXT_W = 20;
const POOL_TEXT_D = 5.6;

function PoolStats({ stats }: { stats: CityStat[] }) {
  const tex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const W = 4096;
    const H = Math.round((W * POOL_TEXT_D) / POOL_TEXT_W);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const font = (w: number, px: number) => `${w} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    const STRETCH = 2.3; // undoes the camera's foreshortening of the flat pool
    const col = W / stats.length;
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    stats.forEach((st, i) => {
      const cx = col * (i + 0.5);
      g.save();
      g.translate(cx, 0);
      g.scale(2, STRETCH * 2); // canvas is 2x for crisp edges
      g.fillStyle = "#ffffff";
      g.font = font(800, 116);
      g.fillText(st.value, 0, 122);
      g.fillStyle = "#e9e9e9";
      g.font = font(700, 62);
      g.fillText(st.label, 0, 196);
      g.restore();
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    return t;
  }, [stats.map((x) => x.value + x.label).join("|")]);
  useEffect(() => () => tex?.dispose(), [tex]);
  if (!tex) return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.42, 0.15]}>
      <planeGeometry args={[POOL_TEXT_W, POOL_TEXT_D]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} fog={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

function Plaza({ layout, stats, onPoolClick }: { layout: Layout; stats?: CityStat[]; onPoolClick?: () => void }) {
  const { focal, outerR } = layout;
  const poolRim = useMemo(() => pillBlock(17, 3.6, 0.32, 0.12), []);
  const pool = useMemo(() => pillBlock(16.2, 3.2, 0.34, 0.05), []);
  // Curved walks between the rows of towers.
  const paths = useMemo(() => {
    const out: THREE.BufferGeometry[] = [];
    for (let r = 0; r <= layout.rows; r++) {
      const R = R0 - ROW_GAP / 2 + r * ROW_GAP;
      const g = new THREE.RingGeometry(R - 1.1, R + 1.1, 96, 1, Math.PI / 2 - SPAN - 0.08, 2 * SPAN + 0.16);
      g.rotateX(-Math.PI / 2);
      out.push(g);
    }
    return out;
  }, [layout.rows]);
  return (
    <group position={[focal.x, 0, focal.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} receiveShadow>
        <circleGeometry args={[R0 - 4, 96]} />
        <meshStandardMaterial color={PATH} roughness={0.95} />
      </mesh>
      {paths.map((g, i) => (
        <mesh key={i} geometry={g} position={[0, 0.008, 0]} receiveShadow>
          <meshStandardMaterial color={PATH} roughness={0.95} />
        </mesh>
      ))}
      <group
        position={[0, 0, -8]}
        onClick={(e) => { e.stopPropagation(); onPoolClick?.(); }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}
      >
        <mesh geometry={poolRim} material={CLAY_TOWER} receiveShadow castShadow />
        <mesh geometry={pool} position={[0, 0.02, 0]} material={POOL} receiveShadow />
        {stats && stats.length > 0 && <PoolStats stats={stats} />}
      </group>
      {/* Outer ring walk that wraps the amphitheatre */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <ringGeometry args={[outerR + ROW_GAP / 2 + 2, outerR + ROW_GAP / 2 + 4.4, 128]} />
        <meshStandardMaterial color={PATH} roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Low clay buildings and trees filling everything outside the amphitheatre. */
function ClayTown({ layout }: { layout: Layout }) {
  const data = useMemo(() => {
    const rand = rng(2024);
    const blocks: THREE.Matrix4[][] = [[], [], []];
    const blockC: THREE.Color[][] = [[], [], []];
    const crowns: THREE.Matrix4[] = [];
    const crownC: THREE.Color[] = [];
    const trunks: THREE.Matrix4[] = [];
    const { focal, outerR } = layout;
    const boards = billboardSpots(layout);
    const inside = (x: number, z: number, pad: number) => {
      const dx = x - focal.x;
      const dz = z - focal.z;
      const R = Math.hypot(dx, dz);
      const a = Math.atan2(dx, -dz);
      if (R < R0 - 3 + pad) return true; // plaza + pool
      if (XMAS && XMAS_TREES(layout).some((t) => Math.hypot(x - t.x, z - t.z) < 7 + pad)) return true;
      for (const b of boards) {
        // Clearing around each billboard, in the board's own frame.
        const lx = (x - b.x) * Math.cos(b.rotY) - (z - b.z) * Math.sin(b.rotY);
        const lz = (x - b.x) * Math.sin(b.rotY) + (z - b.z) * Math.cos(b.rotY);
        if (Math.abs(lx) < BB_W / 2 + 2.5 + pad && lz > -4 - pad && lz < 6 + pad) return true;
      }
      return R < outerR + ROW_GAP / 2 + 5 + pad && Math.abs(a) < SPAN + 0.14 + pad / Math.max(R, 1);
    };
    const tree = (x: number, z: number, s: number) => {
      trunks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
      crowns.push(new THREE.Matrix4().compose(new THREE.Vector3(x, (XMAS ? 2.45 : 1.9) * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 1.1, s)));
      const c = rand();
      crownC.push(new THREE.Color(XMAS ? (c < 0.18 ? "#eef3f2" : c < 0.55 ? "#2f5e47" : c < 0.85 ? "#3b6c52" : "#264f3d") : c < 0.7 ? "#d6ded0" : "#f1f0ec"));
    };
    const CELL = 6.2;
    const behind = focal.z - outerR - 10;
    for (let gx = -42; gx <= 42; gx++) {
      for (let gz = -46; gz <= 18; gz++) {
        const x = gx * CELL + (rand() - 0.5) * 2.2;
        const z = gz * CELL + (rand() - 0.5) * 2.2;
        if (inside(x, z, 1.5)) {
          // Trees ring the plaza and the edges of the amphitheatre.
          if (!inside(x, z, -2.5) && rand() < 0.55) tree(x, z, 0.8 + rand() * 0.5);
          continue;
        }
        const r = rand();
        if (r < 0.2) {
          tree(x, z, 0.8 + rand() * 0.6);
          continue;
        }
        if (r < 0.27) continue; // gardens and gaps
        const v = Math.floor(rand() * 3);
        let h = 0.9 + rand() * 2.6;
        if (Math.hypot(x, z) > 90) h += rand() * 2;
        if (z < behind) h += rand() * rand() * 9; // a soft skyline far behind
        const s = 0.85 + rand() * 0.6;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.floor(rand() * 4) * (Math.PI / 2) + (rand() - 0.5) * 0.3, 0));
        blocks[v].push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, h, s)));
        const c = rand();
        blockC[v].push(new THREE.Color(c < 0.04 ? "#2b2b2b" : c < 0.16 ? TINTS[Math.floor(rand() * TINTS.length)] : CLAY[Math.floor(rand() * CLAY.length)]));
      }
    }
    return { blocks, blockC, crowns, crownC, trunks };
  }, [layout]);
  // Unit-height pill blocks, scaled per instance.
  const geos = useMemo(() => [pillBlock(0.01, 1.2, 1, 0.12), pillBlock(1.8, 1.1, 1, 0.12), pillBlock(3.4, 1.15, 1, 0.12)], []);
  const r0 = useRef<THREE.InstancedMesh>(null);
  const r1 = useRef<THREE.InstancedMesh>(null);
  const r2 = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const trunk = useRef<THREE.InstancedMesh>(null);
  useInstances(r0, data.blocks[0], data.blockC[0]);
  useInstances(r1, data.blocks[1], data.blockC[1]);
  useInstances(r2, data.blocks[2], data.blockC[2]);
  useInstances(crown, data.crowns, data.crownC);
  useInstances(trunk, data.trunks);
  const refs = [r0, r1, r2];
  return (
    <group>
      {geos.map((g, i) => (
        <instancedMesh key={i} ref={refs[i]} args={[g, undefined, data.blocks[i].length]} castShadow receiveShadow>
          <meshStandardMaterial roughness={0.92} />
        </instancedMesh>
      ))}
      <instancedMesh ref={trunk} args={[undefined, undefined, data.trunks.length]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 2.2, 6]} />
        <meshStandardMaterial color="#d6d1c8" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, data.crowns.length]} castShadow receiveShadow>
        {XMAS ? <coneGeometry args={[1.05, 2.7, 12]} /> : <sphereGeometry args={[1, 18, 14]} />}
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
    </group>
  );
}

/** Little black pill pods gliding along the curved walks. */
function Pods({ layout }: { layout: Layout }) {
  const pods = useMemo(() => {
    const rand = rng(5);
    const out: { R: number; a: number; speed: number; loop: boolean }[] = [];
    for (let r = 0; r <= layout.rows; r++) {
      const R = R0 - ROW_GAP / 2 + r * ROW_GAP;
      for (let k = 0; k < 2; k++) out.push({ R, a: (rand() * 2 - 1) * SPAN, speed: (rand() < 0.5 ? -1 : 1) * (1.6 + rand() * 1.4) / R, loop: false });
    }
    const outer = layout.outerR + ROW_GAP / 2 + 3.2;
    for (let k = 0; k < 8; k++) out.push({ R: outer, a: rand() * Math.PI * 2, speed: (k % 2 ? 1 : -1) * 2.4 / outer, loop: true });
    return out;
  }, [layout]);
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt) => {
    pods.forEach((p, i) => {
      p.a += p.speed * Math.min(dt, 0.1);
      if (!p.loop && Math.abs(p.a) > SPAN + 0.05) {
        p.speed *= -1;
        p.a = Math.sign(p.a) * (SPAN + 0.05);
      }
      const g = refs.current[i];
      if (!g) return;
      g.position.set(layout.focal.x + Math.sin(p.a) * p.R, 0.42, layout.focal.z - Math.cos(p.a) * p.R);
      g.rotation.y = -p.a + (p.speed > 0 ? 0 : Math.PI);
    });
  });
  return (
    <group>
      {pods.map((_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow material={BAR}>
            <capsuleGeometry args={[0.36, 1.1, 6, 16]} />
          </mesh>
          <mesh position={[0, 0.12, 0]} rotation={[0, 0, Math.PI / 2]} material={GLASS} scale={[0.8, 0.72, 1.05]}>
            <capsuleGeometry args={[0.3, 0.7, 6, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}


// ---------------------------------------------------------------------------
// The billboard: a 6:1 digital screen raised at the back centre of the
// amphitheatre, facing the plaza. Shows the live banner ad (1200 x 200), or a
// "your ad here" card when the slot is free.
// ---------------------------------------------------------------------------
export type CityBillboard = {
  id: string;
  image: string | null; // advertiser's desktop creative, 6:1
  label: string;
  price?: string;
  sponsored: boolean;
  onClick: () => void;
};

const BB_W = 17;
const BB_H = BB_W / 6;
const BB_BOTTOM = 4;

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function useBillboardTexture(b: CityBillboard) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    const W = 2400;
    const H = 400;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const font = (w: number, px: number) => `${w} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    const badge = () => {
      g.font = font(700, 40);
      const tw = g.measureText("AD").width;
      g.fillStyle = "rgba(255,255,255,0.92)";
      g.beginPath();
      g.roundRect(W - tw - 92, 28, tw + 56, 62, 14);
      g.fill();
      g.fillStyle = "#0d0d0d";
      g.textBaseline = "middle";
      g.fillText("AD", W - tw - 64, 60);
    };
    const house = () => {
      g.fillStyle = "#0d0d0d";
      g.fillRect(0, 0, W, H);
      // StartupBar mark
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.roundRect(110, H / 2 - 34, 150, 68, 34);
      g.fill();
      g.textBaseline = "middle";
      g.font = font(700, 150);
      g.fillText("Your ad here.", 320, H / 2 + 8);
      const cta = `Advertise${b.price ? ` · ${b.price}/week` : ""}  →`;
      g.font = font(600, 64);
      const bw = g.measureText(cta).width + 120;
      const bx = W - 110 - bw;
      g.beginPath();
      g.roundRect(bx, H / 2 - 66, bw, 132, 66);
      g.fill();
      g.fillStyle = "#0d0d0d";
      g.fillText(cta, bx + 60, H / 2 + 4);
      g.fillStyle = "#9a9a9a";
      g.font = font(500, 54);
      const sub = "Seen by every visitor to Startup City";
      const sw = g.measureText(sub).width;
      const left = 320 + 1050;
      if (left + sw < bx - 60) g.fillText(sub, left, H / 2 + 6);
    };
    const finish = () => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex((old) => {
        old?.dispose();
        return t;
      });
    };
    const fallback = () => {
      // Creative couldn't be drawn into WebGL: show the advertiser's name instead.
      g.fillStyle = "#0d0d0d";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#ffffff";
      g.textBaseline = "middle";
      let size = 150;
      g.font = font(700, size);
      while (g.measureText(b.label).width > W - 400 && size > 70) g.font = font(700, (size -= 6));
      g.fillText(b.label, (W - g.measureText(b.label).width) / 2, H / 2 + 8);
      badge();
      finish();
    };
    if (!b.image) {
      house();
      finish();
      return;
    }
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!alive) return;
      // Cover-fit the creative into the 6:1 screen.
      const s = Math.max(W / img.width, H / img.height);
      const w = img.width * s;
      const h = img.height * s;
      g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      badge();
      finish();
    };
    img.onerror = () => alive && fallback();
    img.src = b.image;
    return () => {
      alive = false;
    };
  }, [b.id, b.image, b.label, b.price]);
  return tex;
}

// Twin screens on the open flanks of the amphitheatre, each turned to face
// the starting camera so the ad reads square-on.
const BB_CENTER_Y = BB_BOTTOM + BB_H / 2 + 0.5;
function billboardSpots(layout: Layout) {
  // In the foreground, either side of the pool, mirrored.
  const eye = new THREE.Vector3(0, 0, layout.focal.z + 57);
  return [-1, 1].map((side) => {
    const x = layout.focal.x + side * layout.outerR * 0.415;
    const z = layout.focal.z + 2;
    const rotY = Math.atan2(eye.x - x, eye.z - z);
    return {
      x, z, rotY,
      center: new THREE.Vector3(x, BB_CENTER_Y, z),
      normal: new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY)),
      width: BB_W,
      height: BB_H,
    };
  });
}
type BoardSpot = ReturnType<typeof billboardSpots>[number];

function Billboard({ layout, billboard, focused, onFocus }: { layout: Layout; billboard: CityBillboard; focused: number | null; onFocus: (i: number) => void }) {
  const tex = useBillboardTexture(billboard);
  const [hover, setHover] = useState(false);
  const frame = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(roundedRect(BB_W + 1, BB_H + 1, 0.9), { depth: 0.7, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 3 });
    g.translate(0, 0, -0.75);
    return g;
  }, []);
  const screen = useMemo(() => {
    const g = new THREE.ShapeGeometry(roundedRect(BB_W, BB_H, 0.45), 8);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / BB_W + 0.5, pos.getY(i) / BB_H + 0.5);
    uv.needsUpdate = true;
    return g;
  }, []);
  const pylon = useMemo(() => pillBlock(0.01, 0.55, BB_BOTTOM + 0.5, 0.1), []);
  const spots = useMemo(() => billboardSpots(layout), [layout]);
  // First click flies the camera to the screen; a click on the focused screen opens it.
  const events = (i: number) => ({
    onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); if (focused === i) billboard.onClick(); else onFocus(i); },
    onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { setHover(false); document.body.style.cursor = ""; },
  });
  return (
    <group>
      {spots.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, p.rotY, 0]}>
          {[-BB_W * 0.3, BB_W * 0.3].map((x) => (
            <mesh key={x} geometry={pylon} position={[x, 0, -0.4]} material={CLAY_TOWER} castShadow receiveShadow />
          ))}
          <group position={[0, BB_CENTER_Y, 0]} {...events(i)}>
            <mesh geometry={frame} material={BAR} castShadow />
            {tex && (
              <mesh geometry={screen} position={[0, 0, 0.1]}>
                <meshBasicMaterial map={tex} toneMapped={false} color={hover ? "#ffffff" : "#f2f2f2"} />
              </mesh>
            )}
            {focused === i && (
              <Html position={[0, -BB_H / 2 - 1.6, 0.4]} center zIndexRange={[40, 0]}>
                <CtaBar ctas={[{ label: billboard.sponsored ? `Visit ${billboard.label}` : `Advertise here${billboard.price ? ` · ${billboard.price}/wk` : ""}`, onClick: billboard.onClick }]} />
              </Html>
            )}
          </group>
        </group>
      ))}
    </group>
  );
}


// ---------------------------------------------------------------------------
// Plaza plaques: a row of three low white plaques in front of the pool.
// Most seen today · #1 on StartupBid · Top contributor today. Each leans back
// so it reads from the starting camera without competing with the pool.
// ---------------------------------------------------------------------------
export type CityPlaque = {
  key: string;
  caption: string; // top left, e.g. "MOST SEEN TODAY"
  ground?: string; // painted on the floor in front, e.g. "Most Seen"
  unit: string; // top right, e.g. "VIEWS"
  name: string; // startup name, or an empty-state line
  logo: string | null;
  amount: string;
  ctas: { label: string; onClick: () => void }[]; // first one is the main action
};

const PLQ_W = 9.5;
const PLQ_H = 2.9;
const PLQ_TILT = THREE.MathUtils.degToRad(42);
const PLQ_Y = 1.25;
const PLQ_GAP = 11; // centre to centre

// The pool with its stats, seen from the front and above so the text reads flat-on.
function poolSpot(layout: Layout): BoardSpot {
  const view = THREE.MathUtils.degToRad(38);
  const x = layout.focal.x;
  const z = layout.focal.z - 8;
  return { x, z, rotY: 0, center: new THREE.Vector3(x, 0.4, z), normal: new THREE.Vector3(0, Math.sin(view), Math.cos(view)), width: 21, height: 3.5 };
}

function plaqueSpots(layout: Layout, count: number): BoardSpot[] {
  const view = THREE.MathUtils.degToRad(40);
  const eyeZ = layout.focal.z + 57;
  return Array.from({ length: count }, (_, i) => {
    const x = layout.focal.x + (i - (count - 1) / 2) * PLQ_GAP;
    const z = layout.focal.z + 4 + Math.abs(i - (count - 1) / 2) * 0.8;
    const rotY = Math.atan2(-x + layout.focal.x, eyeZ - z);
    return {
      x, z, rotY,
      center: new THREE.Vector3(x, PLQ_Y, z),
      normal: new THREE.Vector3(Math.sin(rotY) * Math.cos(view), Math.sin(view), Math.cos(rotY) * Math.cos(view)),
      width: PLQ_W * 1.25,
      height: PLQ_H * 0.85,
    };
  });
}

function usePlaqueTexture(p: CityPlaque) {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    const W = 1600;
    const H = Math.round((W * PLQ_H) / PLQ_W);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    const font = (w: number, px: number) => `${w} ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    const paint = (img?: HTMLImageElement) => {
      g.fillStyle = "#0d0d0d";
      g.fillRect(0, 0, W, H);
      g.textBaseline = "middle";
      const pad = 90;
      g.fillStyle = "#ffffff";
      g.font = font(700, 62);
      g.fillText(p.caption, pad, 140);
      g.textAlign = "right";
      g.fillText(p.unit, W - pad, 140);
      const lineY = H - 175;
      g.fillStyle = "#ffffff";
      g.font = font(700, 118);
      g.fillText(p.amount, W - pad, lineY);
      const amountW = g.measureText(p.amount).width;
      g.textAlign = "left";
      // Logo tile; the startup's initial until (or unless) the logo loads.
      let x = pad;
      g.save();
      g.beginPath();
      g.roundRect(x, lineY - 70, 140, 140, 34);
      g.clip();
      g.fillStyle = "#ffffff";
      g.fillRect(x, lineY - 70, 140, 140);
      if (img) g.drawImage(img, x, lineY - 70, 140, 140);
      else {
        g.fillStyle = "#0d0d0d";
        g.font = font(800, 92);
        g.textAlign = "center";
        g.fillText((p.name.trim()[0] ?? "?").toUpperCase(), x + 70, lineY + 4);
        g.textAlign = "left";
      }
      g.restore();
      x += 172;
      g.fillStyle = "#ffffff";
      const room = W - pad - amountW - 60 - x;
      let size = 124;
      g.font = font(700, size);
      while (g.measureText(p.name).width > room && size > 60) g.font = font(700, (size -= 4));
      g.fillText(p.name, x, lineY + 4, room);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex((old) => {
        old?.dispose();
        return t;
      });
    };
    paint();
    if (!p.logo) return;
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => alive && paint(img);
    img.src = p.logo;
    return () => {
      alive = false;
    };
  }, [p.key, p.caption, p.unit, p.name, p.logo, p.amount]);
  return tex;
}

const PLQ_PLINTH = pillBlock(PLQ_W - 2.6, 1.2, 0.3, 0.1);
const PLQ_FRAME = (() => {
  const g = new THREE.ExtrudeGeometry(roundedRect(PLQ_W + 0.5, PLQ_H + 0.5, 0.6), { depth: 0.35, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 3 });
  g.translate(0, 0, -0.45);
  return g;
})();
const PLQ_SCREEN = (() => {
  const g = new THREE.ShapeGeometry(roundedRect(PLQ_W, PLQ_H, 0.4), 8);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / PLQ_W + 0.5, pos.getY(i) / PLQ_H + 0.5);
  uv.needsUpdate = true;
  return g;
})();

/** A word painted on the plaza floor, stretched so it reads from the low camera. */
const FLOOR_W = 8.5;
const FLOOR_D = 2.4;
function FloorLabel({ text }: { text: string }) {
  const tex = useMemo(() => {
    if (typeof document === "undefined") return null;
    const W = 2048;
    const H = Math.round((W * FLOOR_D) / FLOOR_W);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const g = c.getContext("2d")!;
    // A black pill painted on the floor with spaced white capitals, drawn
    // stretched in depth so it reads as a clean badge from the low camera.
    const label = text.toUpperCase();
    const STRETCH = 2.4;
    g.save();
    g.translate(W / 2, H / 2);
    g.scale(1, STRETCH);
    const set = (px: number) => {
      g.font = `700 ${px}px "Inter", "Helvetica Neue", Arial, sans-serif`;
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(px * 0.16)}px`;
    };
    let size = 92;
    set(size);
    while (g.measureText(label).width > W - 360 && size > 50) set((size -= 4));
    const tw = g.measureText(label).width;
    const ph = size * 1.9;
    const pw = tw + size * 2.4;
    g.fillStyle = "#0d0d0d";
    g.beginPath();
    g.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
    g.fill();
    // little live dot before the words
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(-tw / 2 - size * 0.55, 0, size * 0.16, 0, Math.PI * 2);
    g.fill();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, size * 0.2, size * 0.06);
    g.restore();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 16;
    return t;
  }, [text]);
  useEffect(() => () => tex?.dispose(), [tex]);
  if (!tex) return null;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 3.1]}>
      <planeGeometry args={[FLOOR_W, FLOOR_D]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
}

/** Compact action bar under a focused billboard or plaque. */
function CtaBar({ logo, ctas }: { logo?: string | null; ctas: { label: string; onClick: () => void }[] }) {
  const [logoOk, setLogoOk] = useState(true);
  return (
    <div className="city-cta-bar" onPointerDown={(e) => e.stopPropagation()}>
      {ctas.map((c, i) => (
        <button key={c.label} type="button" className={i === 0 ? "is-main" : undefined} onClick={(e) => { e.stopPropagation(); c.onClick(); }}>
          {i === 0 && logo !== undefined && (logo && logoOk
            ? <img src={logo} alt="" onError={() => setLogoOk(false)} />
            : <i aria-hidden>{(c.label.trim()[0] ?? "").toUpperCase()}</i>)}
          <span>{c.label}</span>
          <svg viewBox="0 0 12 12" aria-hidden><path d="M3.5 8.5l5-5M4.5 3.5h4v4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      ))}
    </div>
  );
}

function Plaque({ spot, plaque, focused, onFocus }: { spot: BoardSpot; plaque: CityPlaque; focused: boolean; onFocus: () => void }) {
  const tex = usePlaqueTexture(plaque);
  const [hover, setHover] = useState(false);
  const main = plaque.ctas[0];
  return (
    <group position={[spot.x, 0, spot.z]} rotation={[0, spot.rotY, 0]}>
      <mesh geometry={PLQ_PLINTH} material={CLAY_TOWER} castShadow receiveShadow />
      {plaque.ground && <FloorLabel text={plaque.ground} />}
      <group
        position={[0, PLQ_Y, 0]}
        rotation={[-PLQ_TILT, 0, 0]}
        onClick={(e) => { e.stopPropagation(); if (focused && main) main.onClick(); else onFocus(); }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = ""; }}
      >
        <mesh geometry={PLQ_FRAME} material={BAR} castShadow />
        {tex && (
          <mesh geometry={PLQ_SCREEN} position={[0, 0, 0.06]}>
            <meshBasicMaterial map={tex} toneMapped={false} color={hover ? "#ffffff" : "#ececec"} />
          </mesh>
        )}
        {focused && (
          // Pinned to the plaque's bottom edge and pushed down on screen, so it
          // never covers the plaque whatever the camera angle.
          <Html position={[0, -PLQ_H / 2 - 0.3, 0.1]} center zIndexRange={[40, 0]}>
            <div style={{ transform: "translateY(calc(50% + 10px))" }}>
              <CtaBar logo={plaque.logo} ctas={plaque.ctas} />
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
export type CameraCommand = { kind: "zoomIn" | "zoomOut" | "reset"; nonce: number };

// The approved starting view: a low, cinematic angle (18.4° above the plaza),
// 89.87 units back, aimed just in front of the first row. Measured on a 3:1
// pill with 8 rows of towers.
const HOME_ELEV = THREE.MathUtils.degToRad(18.4);
const HOME_DIST = 89.87;
const HOME_ASPECT = 3;
const HOME_OUTER_R = 75.2;

function homeView(layout: Layout, widthPx: number, aspect: number, fovDeg: number) {
  const target = new THREE.Vector3(0, 2, layout.focal.z - (R0 + layout.outerR) / 2 + 20);
  if (aspect >= 1.5) {
    // Desktop, tablet and phone: the locked view. Narrower pills step back so the full
    // width still fits; wider ones keep the same framing and show more town.
    const grow = (layout.outerR + 6) / (HOME_OUTER_R + 6);
    const dist = HOME_DIST * grow * Math.max(1, HOME_ASPECT / aspect);
    return { pos: target.clone().add(new THREE.Vector3(0, Math.sin(HOME_ELEV) * dist, Math.cos(HOME_ELEV) * dist)), target };
  }
  // Phones: a little higher and wide enough to show the whole amphitheatre.
  const tanH = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2) * aspect;
  const elev = THREE.MathUtils.degToRad(48);
  const fullWidth = 2 * Math.sin(SPAN) * (layout.outerR + 6);
  // Wide enough to include the twin billboards on the flanks.
  const across = Math.max(fullWidth * 0.98, THREE.MathUtils.clamp(widthPx / 8.5, 78, 140)) + BB_W * 0.9;
  const dist = across / 2 / tanH;
  const aim = target.clone().add(new THREE.Vector3(0, 0, -3));
  return { pos: aim.clone().add(new THREE.Vector3(0, Math.sin(elev) * dist, Math.cos(elev) * dist)), target: aim };
}

/** Campaign preview: the left billboard up close, with the amphitheatre behind it. */
function billboardView(layout: Layout, aspect: number, fovDeg: number) {
  const b = billboardSpots(layout)[0];
  const tanH = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2);
  const dist = (b.width * 1.3) / 2 / (tanH * aspect);
  // Stand a little outside the board, so the view runs past it into the towers.
  const dir = b.normal.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.14);
  const target = b.center.clone().add(new THREE.Vector3(0, 1.9, 0));
  return { pos: target.clone().add(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, dist * 0.1, 0)), target };
}

/** Only the pods move, slowly, so their shadows look the same at 20 updates a second, or 10 mid scroll. */
const SHADOW_MS = 50;
const SHADOW_SCROLL_MS = 100;

/**
 * Decides when the city draws. The scene is heavy, so it must never compete
 * with the page: it stops while off screen, draws at most 60 times a second on
 * fast displays, and takes every other frame while the page itself scrolls.
 */
function RenderPace() {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const shadowAt = useRef(-Infinity);
  const scrolledAt = useRef(-Infinity);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    let raf = 0, drawn = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // A little under the target, so a display's normal jitter never skips a turn.
      if (now - drawn < (now - scrolledAt.current < 150 ? 30 : 14)) return;
      drawn = now;
      invalidate();
    };
    const onScroll = () => { scrolledAt.current = performance.now(); };
    const seen = new IntersectionObserver((entries) => {
      const visible = entries[entries.length - 1]?.isIntersecting ?? true;
      if (visible && !raf) raf = requestAnimationFrame(tick);
      if (!visible) { cancelAnimationFrame(raf); raf = 0; }
    }, { rootMargin: "120px" });
    seen.observe(gl.domElement);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); seen.disconnect(); window.removeEventListener("scroll", onScroll); };
  }, [gl, invalidate]);

  useFrame(() => {
    const now = performance.now();
    if (now - shadowAt.current < (now - scrolledAt.current < 150 ? SHADOW_SCROLL_MS : SHADOW_MS) - 4) return;
    shadowAt.current = now;
    gl.shadowMap.needsUpdate = true;
  });
  return null;
}

function CameraRig({
  controls, focus, board, command, layout, view,
}: {
  controls: React.RefObject<OrbitControlsImpl | null>;
  focus: Tower | null;
  board: BoardSpot | null;
  command: CameraCommand;
  layout: Layout;
  view: "home" | "billboard";
}) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const aspect = size.width / Math.max(1, size.height);
  const home = () => (view === "billboard" ? billboardView(layout, aspect, camera.fov) : homeView(layout, size.width, aspect, camera.fov));

  useEffect(() => {
    const h = home();
    camera.position.copy(h.pos);
    controls.current?.target.copy(h.target);
    controls.current?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Math.round(size.width / 40), Math.round(aspect * 10), layout]);

  useEffect(() => {
    if (!focus) return;
    // Face the bar from the plaza side, a little above it.
    const toward = new THREE.Vector3(layout.focal.x - focus.x, 0, layout.focal.z - focus.z).normalize();
    const target = new THREE.Vector3(focus.x, focus.h - 1.6, focus.z);
    const pos = target.clone().add(toward.multiplyScalar(19)).add(new THREE.Vector3(0, 7, 0));
    goal.current = { pos, target };
  }, [focus, layout]);

  useEffect(() => {
    if (!board) return;
    // Square-on to the screen, close enough that it fills most of the pill's width.
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const fit = Math.max((board.width * 1.45) / 2 / (tanH * aspect), (board.height * 3) / 2 / tanH);
    const target = board.center.clone();
    const pos = target.clone().add(board.normal.clone().multiplyScalar(fit)).add(new THREE.Vector3(0, fit * 0.12, 0));
    goal.current = { pos, target };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board, layout]);

  useEffect(() => {
    if (!command.nonce) return;
    const c = controls.current;
    if (!c) return;
    if (command.kind === "reset") {
      goal.current = home();
      return;
    }
    const off = camera.position.clone().sub(c.target);
    const len = THREE.MathUtils.clamp(off.length() * (command.kind === "zoomIn" ? 0.7 : 1.4), 6, 170);
    goal.current = { pos: c.target.clone().add(off.setLength(len)), target: c.target.clone() };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command]);

  const bound = layout.outerR + 10;
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const t = c.target;
    const cx = THREE.MathUtils.clamp(t.x, -bound, bound);
    const cz = THREE.MathUtils.clamp(t.z, -bound, bound * 0.6);
    const cy = THREE.MathUtils.clamp(t.y, 0, 14);
    if (cx !== t.x || cz !== t.z || cy !== t.y) {
      const d = new THREE.Vector3(cx - t.x, cy - t.y, cz - t.z);
      t.add(d);
      camera.position.add(d);
    }
    if (!goal.current) return;
    const k = 1 - Math.pow(0.002, dt);
    camera.position.lerp(goal.current.pos, k);
    c.target.lerp(goal.current.target, k);
    c.update();
    if (camera.position.distanceTo(goal.current.pos) < 0.05 && c.target.distanceTo(goal.current.target) < 0.05) goal.current = null;
  });

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const stop = () => (goal.current = null);
    c.addEventListener("start", stop);
    return () => c.removeEventListener("start", stop);
  }, [controls]);

  return null;
}


// ---------------------------------------------------------------------------
// Christmas (only in season; see isChristmasSeason)
// ---------------------------------------------------------------------------
/** Just behind each ad board, so the trees peek over them and hide no tower. */
const XMAS_TREES = (layout: Layout) => billboardSpots(layout).map((b) => ({ x: b.x - b.normal.x * 5, z: b.z - b.normal.z * 5 }));
const BULB_COLORS = ["#ff3b3b", "#ffd27a", "#3fd17a", "#ffffff"];

/** A ring of fairy lights round the top of every tower, twinkling softly. */
function TowerLights({ layout }: { layout: Layout }) {
  const sets = useMemo(() => {
    const per: THREE.Matrix4[][] = BULB_COLORS.map(() => []);
    const up = new THREE.Vector3(0, 1, 0);
    const straight = T_LEN;
    const R = T_OUT + 0.08;
    const perim = 2 * straight + 2 * Math.PI * R;
    const N = 26;
    for (const t of layout.towers) for (const y of [t.h - 0.42, t.h * 0.42]) {
      for (let k = 0; k < N; k++) {
        let d = (k / N) * perim, lx: number, lz: number;
        if (d < straight) { lx = -straight / 2 + d; lz = R; }
        else if ((d -= straight) < Math.PI * R) { const a = Math.PI / 2 - d / R; lx = straight / 2 + Math.cos(a) * R; lz = Math.sin(a) * R; }
        else if ((d -= Math.PI * R) < straight) { lx = straight / 2 - d; lz = -R; }
        else { d -= straight; const a = -Math.PI / 2 - d / R; lx = -straight / 2 + Math.cos(a) * R; lz = Math.sin(a) * R; }
        const v = new THREE.Vector3(lx, y, lz).applyAxisAngle(up, t.rotY);
        per[k % BULB_COLORS.length].push(new THREE.Matrix4().makeTranslation(t.x + v.x, v.y, t.z + v.z));
      }
    }
    return per;
  }, [layout]);
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  useInstances(refs[0], sets[0]); useInstances(refs[1], sets[1]); useInstances(refs[2], sets[2]); useInstances(refs[3], sets[3]);
  const mats = useMemo(() => BULB_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    mats.forEach((m, i) => { m.opacity = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.6 + i * 1.7)); });
  });
  return (
    <group>
      {sets.map((set, i) => (
        <instancedMesh key={i} ref={refs[i]} args={[undefined, mats[i], set.length]}>
          <sphereGeometry args={[0.19, 8, 6]} />
        </instancedMesh>
      ))}
    </group>
  );
}

/** The town's Christmas tree, with a star and baubles. */
function ChristmasTree({ x, z }: { x: number; z: number }) {
  const tiers = [
    { y: 4.2, r: 4.3, h: 5.6 },
    { y: 7.4, r: 3.4, h: 5 },
    { y: 10.2, r: 2.5, h: 4.3 },
    { y: 12.7, r: 1.6, h: 3.4 },
  ];
  const baubles = useMemo(() => {
    const rand = rng(1225);
    const per: THREE.Matrix4[][] = BULB_COLORS.map(() => []);
    for (const tier of tiers) {
      for (let k = 0; k < 14; k++) {
        const f = rand();
        const y = tier.y - tier.h / 2 + f * tier.h * 0.8;
        const rr = tier.r * (1 - (y - (tier.y - tier.h / 2)) / tier.h) + 0.15;
        const a = rand() * Math.PI * 2;
        per[k % BULB_COLORS.length].push(new THREE.Matrix4().makeTranslation(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr));
      }
    }
    return per;
  }, [x, z]);
  const refs = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  useInstances(refs[0], baubles[0]); useInstances(refs[1], baubles[1]); useInstances(refs[2], baubles[2]); useInstances(refs[3], baubles[3]);
  const star = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (star.current) star.current.rotation.y = clock.elapsedTime * 0.6; });
  return (
    <group>
      <mesh position={[x, 0.8, z]} castShadow>
        <cylinderGeometry args={[0.55, 0.7, 1.6, 12]} />
        <meshStandardMaterial color="#6b4a33" roughness={0.9} />
      </mesh>
      {tiers.map((t, i) => (
        <group key={i}>
          <mesh position={[x, t.y, z]} castShadow receiveShadow>
            <coneGeometry args={[t.r, t.h, 24]} />
            <meshStandardMaterial color={i % 2 ? "#2c5a43" : "#24503b"} roughness={0.85} />
          </mesh>
          {/* A dusting of snow on each tier */}
          <mesh position={[x, t.y + t.h * 0.18, z]}>
            <coneGeometry args={[t.r * 0.64, t.h * 0.64, 24]} />
            <meshStandardMaterial color="#f4f8fb" roughness={1} transparent opacity={0.55} />
          </mesh>
        </group>
      ))}
      {baubles.map((set, i) => (
        <instancedMesh key={i} ref={refs[i]} args={[undefined, undefined, set.length]}>
          <sphereGeometry args={[0.26, 12, 10]} />
          <meshBasicMaterial color={BULB_COLORS[i]} toneMapped={false} />
        </instancedMesh>
      ))}
      <mesh ref={star} position={[x, 15, z]}>
        <octahedronGeometry args={[0.8, 0]} />
        <meshBasicMaterial color="#fff3c4" toneMapped={false} />
      </mesh>
      <pointLight position={[x, 15, z]} color="#ffe6a8" intensity={18} distance={18} />
    </group>
  );
}

/** Snow drifting down over the whole city. */
function CitySnow({ layout }: { layout: Layout }) {
  const COUNT = COARSE ? 900 : 2200;
  const W = layout.outerR * 2 + 120;
  const H = 70;
  const { geo, speed } = useMemo(() => {
    const rand = rng(77);
    const pos = new Float32Array(COUNT * 3);
    const speed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = layout.focal.x + (rand() - 0.5) * W;
      pos[i * 3 + 1] = rand() * H;
      pos[i * 3 + 2] = layout.focal.z + (rand() - 0.6) * W;
      speed[i] = 1.2 + rand() * 1.6;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo, speed };
  }, [layout, COUNT, W]);
  useEffect(() => () => geo.dispose(), [geo]);
  const dot = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.8)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }, []);
  useFrame(({ clock }, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    const p = a.array as Float32Array;
    const t = clock.elapsedTime;
    const step = Math.min(dt, 0.05);
    for (let i = 0; i < COUNT; i++) {
      p[i * 3 + 1] -= speed[i] * step;
      p[i * 3] += Math.sin(t * 0.7 + i) * 0.4 * step;
      if (p[i * 3 + 1] < 0) p[i * 3 + 1] += H;
    }
    a.needsUpdate = true;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial map={dot} size={0.45} sizeAttenuation transparent depthWrite={false} color="#ffffff" opacity={0.95} />
    </points>
  );
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
const COARSE = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

export default function CityScene({
  startups, selectedId, onSelect, autoRotate, command, billboard, plaques = [], stats, view = "home",
}: {
  startups: Startup[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  autoRotate: boolean;
  command: CameraCommand;
  billboard?: CityBillboard | null;
  plaques?: CityPlaque[];
  stats?: CityStat[];
  /** "home" is the locked Network view; "billboard" frames one ad screen for the campaign preview. */
  view?: "home" | "billboard";
}) {
  const layout = useMemo(() => layoutCity(startups), [startups]);
  const [hovered, setHovered] = useState<string | null>(null);
  const controls = useRef<OrbitControlsImpl>(null);
  const focus = useMemo(() => layout.towers.find((t) => t.s.id === selectedId) ?? null, [layout, selectedId]);
  const spots = useMemo(() => [...billboardSpots(layout), ...plaqueSpots(layout, plaques.length), poolSpot(layout)], [layout, plaques.length]);
  const poolIdx = 2 + plaques.length;
  const [boardIdx, setBoardIdx] = useState<number | null>(null);
  useEffect(() => { if (selectedId) setBoardIdx(null); }, [selectedId]);
  useEffect(() => { if (command.nonce) setBoardIdx(null); }, [command]);
  const reach = layout.outerR + 40;

  return (
    <Canvas
      frameloop="demand"
      shadows="soft"
      dpr={[1, COARSE ? 1.5 : 2]}
      camera={{ fov: 30, near: 0.5, far: 900 }}
      gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.02 }}
      onPointerMissed={() => { onSelect(null); setBoardIdx(null); }}
    >
      <RenderPace />
      <color attach="background" args={[HAZE]} />
      <fog attach="fog" args={[HAZE, 90, 380]} />
      <hemisphereLight args={["#ffffff", "#e6e1d8", 1.15]} />
      <directionalLight
        castShadow
        position={[-55, 80, 45]}
        intensity={2.1}
        color="#fffaf2"
        shadow-mapSize={COARSE ? [2048, 2048] : [4096, 4096]}
        shadow-camera-left={-reach}
        shadow-camera-right={reach}
        shadow-camera-top={reach}
        shadow-camera-bottom={-reach}
        shadow-camera-near={1}
        shadow-camera-far={320}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      />
      <Environment preset="city" environmentIntensity={0.3} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1600, 1600]} />
        <meshStandardMaterial color={GROUND} roughness={1} />
      </mesh>
      <Plaza layout={layout} stats={stats} onPoolClick={() => { onSelect(null); setBoardIdx(poolIdx); }} />
      <ClayTown layout={layout} />
      {XMAS && view === "home" && <><TowerLights layout={layout} />{XMAS_TREES(layout).map((t, i) => <ChristmasTree key={i} x={t.x} z={t.z} />)}<CitySnow layout={layout} /></>}
      <Pods layout={layout} />
      {plaques.map((pl, i) => (
        <Plaque key={i} spot={spots[2 + i]} plaque={pl} focused={boardIdx === 2 + i} onFocus={() => { onSelect(null); setBoardIdx(2 + i); }} />
      ))}
      {billboard && <Billboard layout={layout} billboard={billboard} focused={boardIdx} onFocus={(i) => { onSelect(null); setBoardIdx(i); }} />}
      {layout.towers.map((t) => (
        <TowerMesh
          key={t.s.id}
          t={t}
          selected={t.s.id === selectedId}
          // One tag at a time: the hovered tower, else the selected one.
          tagged={t.s.id === (hovered ?? selectedId)}
          onSelect={onSelect}
          onHover={setHovered}
        />
      ))}

      <OrbitControls
        ref={controls}
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate && !selectedId && boardIdx === null}
        autoRotateSpeed={0.35}
        minPolarAngle={0.15}
        maxPolarAngle={1.25}
        minDistance={6}
        maxDistance={170}
        enablePan
        screenSpacePanning={false}
      />
      <CameraRig controls={controls} focus={focus} board={boardIdx === null ? null : spots[boardIdx] ?? null} command={command} layout={layout} view={view} />

      {!COARSE && (
        <EffectComposer multisampling={0}>
          <N8AO aoRadius={2.2} intensity={3} distanceFalloff={0.7} quality="medium" halfRes />
          <SMAA />
        </EffectComposer>
      )}
    </Canvas>
  );
}
