import * as THREE from 'three';
import { HALF_D, HALF_W, ROOM_H, type RoomId } from '../game/rooms';
import { at, canvasTexture, capsule, cyl, group, markShared, mat, plane, rbox, sph, torus } from './kit';
import type { SpeakerId } from '../game/talk';
import { chopper, cook, sittingCat, sittingDog, sleepingBaby, sleepingCat, sweeper, teaAndPaper, type Actor } from './npcs';

import type { BedroomTheme } from '../game/decor';
export type { BedroomTheme };

/**
 * 'front' looks in through the open front (wide screens). 'side' looks in across the room's
 * depth from one side (upright phones), with that side's wall left out; see SIDE_CAMERA.
 */
export type RoomView = 'front' | 'side';

/** Which side the camera stands on in the side view (x sign): the side with low furniture. */
export const SIDE_CAMERA: Record<RoomId, -1 | 1> = { bedroom: -1, living: -1, kitchen: -1, entry: 1 };

export interface RoomBuild {
  root: THREE.Group;
  /** Glow-in-the-dark sticker materials. */
  glow: THREE.MeshStandardMaterial[];
  /** Holiday light bulbs, each with a twinkle phase. */
  bulbs: { m: THREE.MeshStandardMaterial; phase: number }[];
  /** Lantern/lamp shades that light up after dark. */
  lamps: THREE.MeshStandardMaterial[];
  lampLights: THREE.PointLight[];
  /** Window glass: day sky vs night sky. */
  sky: THREE.MeshStandardMaterial[];
  /** The family and pets going about their day: each frame advances their idle animation. */
  actors: Actor[];
}

const npcPickGeo = new THREE.SphereGeometry(1, 12, 8);
const npcPickMat = new THREE.MeshBasicMaterial({ visible: false });
markShared(npcPickGeo);
markShared(npcPickMat);

/**
 * Adds someone to the room. `speaker` makes them tappable: an invisible, generous pick shape
 * around them (left out of the furniture heights) carries their id for the scene to find.
 */
function addActor(b: RoomBuild, a: { obj: THREE.Object3D; act: Actor }, speaker: SpeakerId) {
  b.root.add(a.obj);
  b.actors.push(a.act);
  a.act(0);
  a.obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(a.obj);
  const size = box.getSize(new THREE.Vector3());
  const pick = new THREE.Mesh(npcPickGeo, npcPickMat);
  box.getCenter(pick.position);
  pick.scale.set(Math.max(0.3, size.x * 0.6), Math.max(0.3, size.y * 0.6), Math.max(0.3, size.z * 0.6));
  pick.userData.ghost = true;
  pick.userData.speaker = speaker;
  b.root.add(pick);
}

const WOOD = '#c99a6b';
const WOOD_LIGHT = '#e3c196';
const WOOD_DARK = '#9b6d47';
const INK = '#3b3340';

function newBuild(): RoomBuild {
  return { root: new THREE.Group(), glow: [], bulbs: [], lamps: [], lampLights: [], sky: [], actors: [] };
}

/* ---------- textures ---------- */

function planks(base: string, line: string) {
  return canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      const y = (r * s) / rows;
      ctx.fillStyle = r % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(120,70,30,0.05)';
      ctx.fillRect(0, y, s, s / rows);
      ctx.fillStyle = line;
      ctx.fillRect(0, y, s, 2);
      const off = (r * 137) % s;
      ctx.fillRect(off, y, 2, s / rows);
      ctx.fillRect((off + s / 2) % s, y, 2, s / rows);
    }
  }, [2, 1.5]);
}

function tatami() {
  return canvasTexture(512, (ctx, s) => {
    ctx.fillStyle = '#cfd57c';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 4) {
      ctx.fillStyle = y % 8 ? 'rgba(140,140,60,0.10)' : 'rgba(255,255,220,0.12)';
      ctx.fillRect(0, y, s, 2);
    }
    ctx.fillStyle = '#4f8a45';
    // Two mats per tile, with cloth borders.
    ctx.fillRect(0, 0, s, 14);
    ctx.fillRect(0, s / 2 - 7, s, 14);
    ctx.fillRect(0, 0, 14, s);
    ctx.fillRect(s / 2 - 7, s / 2, 14, s / 2);
  }, [2, 1.5]);
}

function tiles(a: string, b: string) {
  return canvasTexture(256, (ctx, s) => {
    const n = 4;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        ctx.fillStyle = (i + j) % 2 ? a : b;
        ctx.fillRect((i * s) / n, (j * s) / n, s / n, s / n);
      }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      ctx.beginPath();
      ctx.moveTo((i * s) / n, 0);
      ctx.lineTo((i * s) / n, s);
      ctx.moveTo(0, (i * s) / n);
      ctx.lineTo(s, (i * s) / n);
      ctx.stroke();
    }
  }, [4, 3]);
}

function stone() {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#d8d2c8';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#bdb5a8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const x = i * 64 + (j % 2) * 32;
        ctx.strokeRect(x + 3, j * 64 + 3, 58, 58);
      }
    }
  }, [3, 1]);
}

function shoji() {
  return canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#b98a5c';
    for (let i = 0; i <= 4; i++) ctx.fillRect((i * s) / 4 - 4, 0, 8, s);
    for (let j = 0; j <= 4; j++) ctx.fillRect(0, (j * s) / 4 - 4, s, 8);
  });
}

/* ---------- shell ---------- */

interface ShellOpts {
  wall: string;
  accentWall?: string;
  floor: THREE.Texture;
  trim?: string;
}

function shell(b: RoomBuild, o: ShellOpts) {
  const T = 0.14;
  const trim = o.trim ?? WOOD;
  const slab = at(rbox(HALF_W * 2 + T * 2, 0.16, HALF_D * 2 + T, '#d8b893', 0.05), 0, -0.16, -T / 2);
  const floorMat = new THREE.MeshStandardMaterial({ map: o.floor, roughness: 0.85 });
  const floor = plane(HALF_W * 2, HALF_D * 2, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.002;
  const back = at(rbox(HALF_W * 2 + T * 2, ROOM_H, T, o.accentWall ?? o.wall, 0.05), 0, 0, -HALF_D - T / 2);
  const left = at(rbox(T, ROOM_H, HALF_D * 2, o.wall, 0.05), -HALF_W - T / 2, 0, 0);
  const right = at(rbox(T, ROOM_H, HALF_D * 2, o.wall, 0.05), HALF_W + T / 2, 0, 0);
  for (const w of [back, left, right]) w.castShadow = false;
  // Baseboards and a top rail make the cutaway read as finished.
  const bb = at(rbox(HALF_W * 2, 0.12, 0.05, trim, 0.02), 0, 0, -HALF_D + 0.02);
  const bl = at(rbox(0.05, 0.12, HALF_D * 2, trim, 0.02), -HALF_W + 0.02, 0, 0);
  const br = at(rbox(0.05, 0.12, HALF_D * 2, trim, 0.02), HALF_W - 0.02, 0, 0);
  const rail = at(rbox(HALF_W * 2 + T * 2, 0.1, T + 0.04, trim, 0.04), 0, ROOM_H - 0.04, -HALF_D - T / 2);
  const railL = at(rbox(T + 0.04, 0.1, HALF_D * 2, trim, 0.04), -HALF_W - T / 2, ROOM_H - 0.04, 0);
  const railR = at(rbox(T + 0.04, 0.1, HALF_D * 2, trim, 0.04), HALF_W + T / 2, ROOM_H - 0.04, 0);
  for (const o of [left, bl, railL]) o.userData.wallSide = -1;
  for (const o of [right, br, railR]) o.userData.wallSide = 1;
  b.root.add(slab, floor, back, left, right, bb, bl, br, rail, railL, railR);
}

function windowOnBack(b: RoomBuild, x: number, y: number, w: number, h: number, curtain?: string) {
  const sky = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#bfe6ff', emissiveIntensity: 0.35, roughness: 0.3 });
  b.sky.push(sky);
  const frame = at(rbox(w + 0.16, h + 0.16, 0.08, '#ffffff', 0.04), x, y - 0.08, -HALF_D + 0.02);
  const glass = at(rbox(w, h, 0.09, sky, 0.02), x, y, -HALF_D + 0.02);
  const mullV = at(rbox(0.05, h, 0.1, '#ffffff', 0.02), x, y, -HALF_D + 0.03);
  const mullH = at(rbox(w, 0.05, 0.1, '#ffffff', 0.02), x, y + h / 2 - 0.025, -HALF_D + 0.03);
  const sill = at(rbox(w + 0.3, 0.06, 0.2, '#ffffff', 0.03), x, y - 0.1, -HALF_D + 0.1);
  b.root.add(frame, glass, mullV, mullH, sill);
  if (curtain) {
    const cl = at(rbox(0.32, h + 0.35, 0.08, curtain, 0.04), x - w / 2 - 0.1, y - 0.15, -HALF_D + 0.12);
    const cr = at(rbox(0.32, h + 0.35, 0.08, curtain, 0.04), x + w / 2 + 0.1, y - 0.15, -HALF_D + 0.12);
    const rod = at(rbox(w + 1.0, 0.04, 0.04, WOOD_DARK, 0.02), x, y + h + 0.22, -HALF_D + 0.14);
    b.root.add(cl, cr, rod);
  }
}

function andon(b: RoomBuild, x: number, z: number) {
  const shade = mat('#fff1d0', { emissive: '#ffcf7a', emissiveIntensity: 0.15 }, true);
  b.lamps.push(shade);
  const base = at(rbox(0.5, 0.08, 0.5, WOOD_DARK, 0.03), x, 0, z);
  const body = at(rbox(0.42, 0.72, 0.42, shade, 0.05), x, 0.1, z);
  const posts = [-1, 1].flatMap((i) => [-1, 1].map((k) => at(rbox(0.05, 0.86, 0.05, WOOD_DARK, 0.02), x + i * 0.22, 0.02, z + k * 0.22)));
  const cap = at(rbox(0.52, 0.05, 0.52, WOOD_DARK, 0.02), x, 0.86, z);
  const light = new THREE.PointLight('#ffc875', 0, 4.5, 1.6);
  light.position.set(x, 0.55, z);
  b.lampLights.push(light);
  b.root.add(base, body, ...posts, cap, light);
}

function rugRound(b: RoomBuild, x: number, z: number, r: number, c: string, ring: string) {
  const outer = at(cyl(r, r, 0.02, ring, 48), x, 0.003, z);
  const inner = at(cyl(r - 0.18, r - 0.18, 0.022, c, 48), x, 0.003, z);
  outer.castShadow = inner.castShadow = false;
  b.root.add(outer, inner);
}

function rugRect(b: RoomBuild, x: number, z: number, w: number, d: number, c: string, border: string) {
  const outer = at(rbox(w, 0.02, d, border, 0.01), x, 0.003, z);
  const inner = at(rbox(w - 0.24, 0.022, d - 0.24, c, 0.01), x, 0.003, z);
  outer.castShadow = inner.castShadow = false;
  b.root.add(outer, inner);
}

function frameArt(b: RoomBuild, x: number, y: number, w: number, h: number, fill: string, art: (g: THREE.Group) => void) {
  const g = group(at(rbox(w, h, 0.05, WOOD_LIGHT, 0.02), 0, 0, 0), at(rbox(w - 0.1, h - 0.1, 0.055, fill, 0.01), 0, 0.05, 0.003));
  art(g);
  g.position.set(x, y, -HALF_D + 0.03);
  b.root.add(g);
}

/* ---------- props that show where things belong ---------- */

function toyBlocks() {
  const cols = ['#ef6a5b', '#5f9ee0', '#ffcf4a', '#7cc576'];
  return group(
    at(rbox(0.13, 0.13, 0.13, cols[0], 0.02), -0.07, 0, 0),
    at(rbox(0.13, 0.13, 0.13, cols[1], 0.02), 0.07, 0, 0.02, 0.2),
    at(rbox(0.13, 0.13, 0.13, cols[2], 0.02), 0, 0.13, 0.01, 0.5),
    at(rbox(0.1, 0.1, 0.1, cols[3], 0.02), 0.02, 0, 0.15, 0.3),
  );
}

function toyRobot() {
  return group(
    rbox(0.18, 0.18, 0.12, '#9fb4cf', 0.03),
    at(rbox(0.14, 0.12, 0.11, '#c6d3dc', 0.03), 0, 0.2, 0),
    at(sph(0.02, INK), -0.035, 0.27, 0.056),
    at(sph(0.02, INK), 0.035, 0.27, 0.056),
    at(cyl(0.006, 0.006, 0.07, INK), 0, 0.32, 0),
    at(sph(0.022, '#ef6a5b'), 0, 0.39, 0),
    at(rbox(0.06, 0.05, 0.02, '#ffcf4a', 0.01), 0, 0.08, 0.06),
  );
}

function bookStack(cols: string[]) {
  return group(...cols.map((c, i) => at(rbox(0.32 - i * 0.03, 0.06, 0.42 - i * 0.02, c, 0.015), 0, i * 0.06, 0, (i % 2 ? 1 : -1) * 0.06)));
}

/** Upright books along z from z0, spines facing -x (into the room). */
function bookRow(n: number, z0: number) {
  const cols = ['#e8574c', '#5f9ee0', '#ffcf4a', '#7cc576', '#b88cff', '#ff9b6a'];
  const g = new THREE.Group();
  let z = z0;
  for (let i = 0; i < n; i++) {
    const h = 0.26 + ((i * 7) % 5) * 0.025;
    const w = 0.05 + ((i * 3) % 3) * 0.01;
    g.add(at(rbox(0.24, h, w, cols[i % cols.length], 0.01), 0, 0, z + w / 2));
    z += w + 0.008;
  }
  return g;
}

function gameStack() {
  return group(
    rbox(0.44, 0.08, 0.32, '#7fb8e6', 0.02),
    at(rbox(0.4, 0.08, 0.3, '#9be27f', 0.02), 0, 0.08, 0, 0.12),
    at(rbox(0.36, 0.07, 0.28, '#ff9db0', 0.02), 0, 0.16, 0, -0.08),
  );
}

function photoFrame(c: string) {
  const f = group(rbox(0.2, 0.24, 0.03, c, 0.01), at(rbox(0.15, 0.18, 0.032, '#cfe9ff', 0.005), 0, 0.03, 0.002));
  f.rotation.x = -0.12;
  return f;
}

function teaCup() {
  return group(cyl(0.05, 0.04, 0.08, '#f7f1e8'), at(cyl(0.052, 0.052, 0.015, '#5c9e8f'), 0, 0.05, 0));
}

function softCushion(w: number, h: number, d: number, c: string) {
  return group(rbox(w, h, d, c, 0.04), at(sph(0.02, '#ffd35c'), 0, h, 0));
}

function bowlStack() {
  return group(...[0, 1, 2].map((i) => at(sph(0.13, i % 2 ? '#ffffff' : '#ffd7a8', 1, 0.45, 1), 0, 0.04 + i * 0.04, 0)));
}

function cupPair() {
  return group(at(cyl(0.06, 0.05, 0.12, '#ff9db0'), -0.08, 0, 0), at(cyl(0.06, 0.05, 0.12, '#7fb8e6'), 0.08, 0, 0.02));
}

function spiceJars(n: number) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.14;
    g.add(at(cyl(0.055, 0.055, 0.14, mat('#fff3d1', { rough: 0.3 })), x, 0, 0), at(cyl(0.058, 0.058, 0.035, i ? '#e2553f' : '#7cc576'), x, 0.14, 0));
  }
  return g;
}

function saucepan() {
  const m = mat('#9aa6b4', { rough: 0.35, metal: 0.4 });
  return group(cyl(0.13, 0.12, 0.13, m), at(rbox(0.05, 0.03, 0.22, '#8a5a3c', 0.012), 0, 0.09, -0.22));
}

/** A rail on the wall with a ladle, a spatula and a whisk hanging from it; faces +z. */
function utensilRail() {
  const g = group(at(cyl(0.015, 0.015, 1.1, '#bfc6cf'), 0, 0, 0.05));
  g.children[0].rotation.z = Math.PI / 2;
  const tools: [number, string][] = [[-0.35, '#8a5a3c'], [0, '#e2553f'], [0.35, '#bfc6cf']];
  for (const [x, c] of tools) {
    g.add(at(cyl(0.012, 0.012, 0.36, c), x, -0.38, 0.06));
    g.add(at(sph(0.06, c, 1, 0.5, 1), x, -0.42, 0.07));
  }
  return g;
}

function shoePair(c: string, s: number) {
  const one = () => group(rbox(0.13, 0.08, 0.28, c, 0.04), at(rbox(0.13, 0.03, 0.3, '#fffaf2', 0.012), 0, 0, 0));
  const a = at(one(), -0.08, 0, 0);
  const b2 = at(one(), 0.08, 0, 0.02, 0.1);
  const g = group(a, b2);
  g.scale.setScalar(s);
  return g;
}

/* ---------- bedroom ---------- */

function starShape(r: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i) s.lineTo(px, py);
    else s.moveTo(px, py);
  }
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2 });
}

/** Glow stickers on the back wall and one side wall (sx: -1 left, 1 right). */
function stickers(b: RoomBuild, sx: -1 | 1) {
  const glow = new THREE.MeshStandardMaterial({ color: '#f2ffe4', emissive: '#b8ff9c', emissiveIntensity: 0.05, roughness: 0.6 });
  const glow2 = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#c6f7ff', emissiveIntensity: 0.05, roughness: 0.6 });
  b.glow.push(glow, glow2);
  const starsBack: [number, number, number][] = [
    [-3.3, 2.35, 0.13], [-2.6, 2.6, 0.09], [-1.9, 2.25, 0.11], [-1.0, 2.62, 0.08], [1.5, 2.6, 0.1], [2.2, 2.3, 0.08],
    [3.0, 2.55, 0.12], [3.6, 2.2, 0.07], [-0.4, 2.75, 0.07], [1.0, 2.25, 0.07],
  ];
  for (const [x, y, r] of starsBack) {
    const m = new THREE.Mesh(starShape(r), x > 0 ? glow2 : glow);
    m.position.set(x, y, -HALF_D + 0.01);
    m.rotation.z = x * 0.7;
    b.root.add(m);
  }
  const starsLeft: [number, number, number][] = [[-2.0, 2.4, 0.1], [-0.8, 2.65, 0.08], [0.4, 2.3, 0.11], [1.6, 2.55, 0.09], [2.5, 2.2, 0.07]];
  for (const [z, y, r] of starsLeft) {
    const m = new THREE.Mesh(starShape(r), glow);
    m.position.set(sx * (HALF_W - 0.01), y, z);
    m.rotation.y = -sx * (Math.PI / 2);
    b.root.add(m);
  }
  const planet = (x: number, y: number, z: number, r: number, ry: number, ringed: boolean) => {
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 32), glow);
    g.add(disc);
    if (ringed) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.3, r * 1.55, 40), glow2);
      ring.scale.y = 0.35;
      ring.rotation.z = 0.35;
      ring.position.z = 0.004;
      g.add(ring);
    }
    const crater = new THREE.Mesh(new THREE.CircleGeometry(r * 0.25, 20), glow2);
    crater.position.set(r * 0.3, r * 0.25, 0.003);
    g.add(crater);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    b.root.add(g);
  };
  planet(-2.25, 2.55, -HALF_D + 0.012, 0.2, 0, true);
  planet(2.6, 2.65, -HALF_D + 0.012, 0.15, 0, false);
  planet(sx * (HALF_W - 0.012), 2.4, -1.4, 0.18, -sx * (Math.PI / 2), true);
  planet(sx * (HALF_W - 0.012), 2.6, 1.1, 0.12, -sx * (Math.PI / 2), false);
}

function holidayLights(b: RoomBuild, sx: -1 | 1) {
  const pts: THREE.Vector3[] = [];
  const y = ROOM_H - 0.28;
  // Side wall, front to back, then across the back wall.
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const z = 2.6 - t * 5.5;
    pts.push(new THREE.Vector3(sx * (HALF_W - 0.06), y - Math.sin(t * Math.PI * 3) ** 2 * 0.16, z));
  }
  for (let i = 1; i <= 16; i++) {
    const t = i / 16;
    const x = sx * (HALF_W - 0.1 - t * (HALF_W * 2 - 0.2));
    pts.push(new THREE.Vector3(x, y - Math.sin(t * Math.PI * 4) ** 2 * 0.2, -HALF_D + 0.06));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.008, 6), mat('#3f6b45'));
  b.root.add(wire);
  const colors = ['#ff5d5d', '#ffd35c', '#5fe08a', '#5fb8ff', '#ff8ad8'];
  const n = 30;
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt((i + 0.5) / n);
    const c = colors[i % colors.length];
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.3 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), m);
    bulb.scale.y = 1.35;
    bulb.position.copy(p).add(new THREE.Vector3(0, -0.04, 0));
    b.bulbs.push({ m, phase: i * 1.7 });
    b.root.add(bulb);
  }
  for (const [x, z, c] of [[-1.5, -2.6, '#ff8ad8'], [2.0, -2.6, '#ffd35c'], [-3.6 * -sx, 0.6, '#5fb8ff']] as const) {
    const l = new THREE.PointLight(c, 0, 3, 1.8);
    l.position.set(x, y - 0.2, z);
    b.lampLights.push(l);
    b.root.add(l);
  }
}

interface BedroomLook {
  wall: string;
  accent: string;
  bed: string;
  bedTrim: string;
  rug: string;
  rugRing: string;
  curtain: string;
  chest: string;
  /** Extra touches for the style (a wreath, paper chains...). */
  extras?: (b: RoomBuild, view: RoomView) => void;
}

/** Each bedroom style's colours; every style (seasons included) must have one. */
const BEDROOM_LOOKS: Record<BedroomTheme, BedroomLook> = {
  classic: { wall: '#ffdcc4', accent: '#ffc4a3', bed: '#6fbcef', bedTrim: '#ffffff', rug: '#ffc078', rugRing: '#ff9a5c', curtain: '#ff9f86', chest: '#f48a4b' },
  princess: { wall: '#ffd3e6', accent: '#ffb5d4', bed: '#ff8fbd', bedTrim: '#fff2f7', rug: '#f2a6ff', rugRing: '#d877e0', curtain: '#ff9fca', chest: '#f784b4' },
  space: { wall: '#c9d8ff', accent: '#4a5fc0', bed: '#5fbde8', bedTrim: '#ffd35c', rug: '#8fa4f0', rugRing: '#5a6fc0', curtain: '#6d7fd0', chest: '#7b8fe0' },
  christmas: {
    wall: '#fbeee0', accent: '#2f7d55', bed: '#d9443f', bedTrim: '#ffffff', rug: '#3f9e5f', rugRing: '#f4c430', curtain: '#d9443f', chest: '#d9443f',
    extras: christmasTouches,
  },
};

/** A wreath over the dresser, a paper chain along the back wall and snow on the window. */
function christmasTouches(b: RoomBuild) {
  const wall = -HALF_D + 0.05;
  const wreath = new THREE.Group();
  wreath.add(at(torus(0.26, 0.08, '#2f8f4e'), 0, 0, 0));
  const berries = ['#e0383b', '#ffd35c', '#e0383b', '#ffffff', '#e0383b', '#ffd35c', '#e0383b', '#ffffff'];
  berries.forEach((c, i) => {
    const a = (i / berries.length) * Math.PI * 2;
    wreath.add(at(sph(0.035, c), Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.06));
  });
  for (const s of [-1, 1]) wreath.add(at(sph(0.07, '#e0383b', 1.4, 0.9, 0.5), s * 0.07, -0.25, 0.07));
  wreath.add(at(sph(0.04, '#c0392b'), 0, -0.25, 0.09));
  wreath.position.set(2.2, 1.95, wall + 0.04);
  b.root.add(wreath);
  // Paper chain in red, green and gold, swinging low across the back wall.
  const links = ['#e0383b', '#3f9e5f', '#f4c430'];
  for (let i = 0; i < 26; i++) {
    const x = -3.6 + i * 0.29;
    if (x > -0.15 && x < 1.15) continue; // leave the window clear
    const y = 2.35 - Math.sin(((x + 3.6) / 7.2) * Math.PI * 3) ** 2 * 0.16;
    const link = at(torus(0.05, 0.014, links[i % 3]), x, y, wall);
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    b.root.add(link);
  }
  // Snow piled on the window sill.
  b.root.add(at(sph(0.5, '#ffffff', 1.6, 0.12, 0.25), 0.5, 1.23, wall + 0.05));
}

function buildBedroom(b: RoomBuild, theme: BedroomTheme, view: RoomView) {
  const t = BEDROOM_LOOKS[theme];
  shell(b, { wall: t.wall, accentWall: t.accent, floor: planks('#e2ae74', 'rgba(130,80,40,0.4)') });
  windowOnBack(b, 0.5, 1.3, 1.25, 1.0, t.curtain);
  rugRound(b, 0, 1.4, 1.5, t.rug, t.rugRing);

  // Bed with headboard, mattress, blanket.
  const bed = new THREE.Group();
  bed.add(at(rbox(2.6, 0.36, 2.05, WOOD_LIGHT, 0.08), 0, 0, 0));
  bed.add(at(rbox(2.5, 0.3, 1.95, '#fffaf2', 0.12), 0, 0.36, 0));
  bed.add(at(rbox(2.54, 0.08, 1.15, t.bed, 0.05), 0, 0.6, 0.42));
  bed.add(at(rbox(2.56, 0.07, 0.16, t.bedTrim, 0.03), 0, 0.62, -0.1));
  bed.add(at(rbox(2.7, 1.15, 0.14, WOOD_LIGHT, 0.07), 0, 0, -1.02));
  bed.add(at(rbox(2.2, 0.5, 0.15, t.bed, 0.07), 0, 0.55, -1.0));
  for (const x of [-1.25, 1.25]) bed.add(at(sph(0.08, WOOD), x, 1.18, -1.02));
  bed.position.set(-2.3, 0, -1.925);
  b.root.add(bed);

  // Nightstand with a little drawer.
  b.root.add(at(rbox(0.7, 0.62, 0.6, WOOD_LIGHT, 0.06), -0.55, 0, -2.6));
  b.root.add(at(rbox(0.56, 0.2, 0.04, '#fff3e3', 0.03), -0.55, 0.3, -2.29));
  b.root.add(at(sph(0.03, WOOD_DARK), -0.55, 0.4, -2.26));

  // Dresser: three drawers with knobs.
  b.root.add(at(rbox(2.0, 1.22, 0.65, '#f7f1e8', 0.07), 2.2, 0, -2.625));
  for (let i = 0; i < 3; i++) {
    b.root.add(at(rbox(1.8, 0.32, 0.04, t.chest, 0.05), 2.2, 0.1 + i * 0.37, -2.29));
    for (const dx of [-0.4, 0.4]) b.root.add(at(sph(0.035, '#fffaf2'), 2.2 + dx, 0.26 + i * 0.37, -2.26));
  }

  // Toy chest along the right wall: the toys live on its lid, so some are already there.
  b.root.add(at(rbox(0.9, 0.6, 2.8, t.chest, 0.08), 3.5, 0, 1.0));
  b.root.add(at(rbox(0.94, 0.12, 2.84, '#fff1e2', 0.06), 3.5, 0.6, 1.0));
  for (const z of [0.2, 1.8]) b.root.add(at(rbox(0.06, 0.22, 0.3, '#ffd35c', 0.03), 3.04, 0.3, z));
  for (const [toy, z, ry] of [[toyBlocks(), 0.45, 0.3], [toyRobot(), 1.45, -Math.PI / 2]] as const) {
    toy.scale.setScalar(1.35);
    b.root.add(at(toy, 3.5, 0.72, z, ry));
  }

  // Wall shelf on the right wall: books at one end, keepsakes along it.
  b.root.add(at(rbox(0.6, 0.06, 2.3, WOOD_LIGHT, 0.03), 3.68, 1.6, -0.35));
  for (const z of [-1.3, 0.6]) b.root.add(at(rbox(0.06, 0.24, 0.06, WOOD_DARK, 0.02), 3.92, 1.38, z));
  b.root.add(at(bookStack(['#5f9ee0', '#ffcf4a', '#7cc576']), 3.65, 1.66, -1.3, Math.PI / 2));
  b.root.add(at(photoFrame('#ffb3c7'), 3.75, 1.66, -0.12, -Math.PI / 2));

  andon(b, -3.45, 0.6);
  crib(b, -3.42, 1.95);
  // Stickers and lights go on a wall the camera can see: the far one in the side view.
  const deco = view === 'side' ? (-SIDE_CAMERA.bedroom as -1 | 1) : -1;
  stickers(b, deco);
  holidayLights(b, deco);

  t.extras?.(b, view);
  if (theme === 'princess') {
    const canopy = mat('#ffd6e8', { opacity: 0.78 });
    const crown = at(rbox(1.1, 0.12, 0.6, '#ffd35c', 0.05), -2.3, 2.62, -2.65);
    const drapeL = at(rbox(0.5, 1.7, 0.06, canopy, 0.03), -3.35, 0.95, -2.55);
    const drapeR = at(rbox(0.5, 1.7, 0.06, canopy, 0.03), -1.25, 0.95, -2.55);
    drapeL.rotation.z = 0.1;
    drapeR.rotation.z = -0.1;
    // The drapes would hide the pillow from the side camera.
    b.root.add(crown);
    if (view === 'front') b.root.add(drapeL, drapeR);
    const flags = ['#ff8ab8', '#ffd35c', '#b88cff', '#7fd8ff'];
    for (let i = 0; i < 12; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 3), mat(flags[i % 4]));
      f.rotation.z = Math.PI;
      f.position.set(-3.4 + i * 0.62, 2.18 - Math.sin((i / 11) * Math.PI) * 0.2, -HALF_D + 0.08);
      b.root.add(f);
    }
    b.root.add(at(sph(0.16, '#ffd35c', 1, 1, 0.3), 1.6, 1.9, -HALF_D + 0.06));
  }
  if (theme === 'space') {
    const rocket = new THREE.Group();
    rocket.add(at(cyl(0.16, 0.16, 0.7, '#fdfdfd'), 0, 0.18, 0));
    rocket.add(at(cyl(0, 0.16, 0.3, '#ff5d5d'), 0, 0.88, 0));
    rocket.add(at(sph(0.07, '#5fb8ff', 1, 1, 0.4), 0, 0.6, 0.15));
    for (let i = 0; i < 3; i++) {
      const fin = at(rbox(0.04, 0.26, 0.2, '#ff5d5d', 0.02), Math.cos((i * Math.PI * 2) / 3) * 0.16, 0, Math.sin((i * Math.PI * 2) / 3) * 0.16);
      fin.rotation.y = -(i * Math.PI * 2) / 3;
      rocket.add(fin);
    }
    rocket.position.set(0.2, 0, -2.75);
    rocket.scale.setScalar(0.55);
    b.root.add(rocket);
    const mobile = new THREE.Group();
    const cols = ['#ffb85c', '#5fe08a', '#ff8ad8'];
    for (let i = 0; i < 3; i++) {
      mobile.add(at(cyl(0.006, 0.006, 0.5, INK), -0.4 + i * 0.4, -0.5, 0));
      mobile.add(at(sph(0.11, cols[i]), -0.4 + i * 0.4, -0.55 - (i % 2) * 0.15, 0));
    }
    mobile.add(at(rbox(1.0, 0.03, 0.03, WOOD_DARK, 0.01), 0, 0, 0));
    mobile.position.set(-2.3, 2.75, -1.6);
    b.root.add(mobile);
  }
}

/** A wooden crib along the left wall, the baby asleep inside, a little mobile turning above. */
function crib(b: RoomBuild, x: number, z: number) {
  const w = 0.72;
  const d = 1.2;
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(at(rbox(0.06, 0.98, 0.06, WOOD_LIGHT, 0.02), (sx * w) / 2, 0, (sz * d) / 2));
  g.add(at(rbox(w - 0.04, 0.12, d - 0.04, '#fffaf2', 0.05), 0, 0.3, 0));
  g.add(at(rbox(w, 0.04, d, WOOD_LIGHT, 0.015), 0, 0.26, 0));
  for (const sx of [-1, 1]) {
    g.add(at(rbox(0.05, 0.05, d, WOOD_LIGHT, 0.02), (sx * w) / 2, 0.9, 0));
    for (let i = 1; i < 9; i++) g.add(at(cyl(0.012, 0.012, 0.58, '#fff3e3'), (sx * w) / 2, 0.32, -d / 2 + (i * d) / 9));
  }
  for (const sz of [-1, 1]) {
    g.add(at(rbox(w, 0.05, 0.05, WOOD_LIGHT, 0.02), 0, 0.9, (sz * d) / 2));
    for (let i = 1; i < 5; i++) g.add(at(cyl(0.012, 0.012, 0.58, '#fff3e3'), -w / 2 + (i * w) / 5, 0.32, (sz * d) / 2));
  }
  // Mobile on an arm from the back post: stars and a moon turning slowly over the pillow.
  g.add(at(cyl(0.015, 0.015, 0.6, WOOD_LIGHT), -w / 2, 0.98, -d / 2 + 0.05));
  g.add(at(cyl(0.012, 0.012, 0.36, WOOD_LIGHT), -w / 2 + 0.18, 1.58, -d / 2 + 0.05).rotateZ(-Math.PI / 2));
  const mobile = new THREE.Group();
  mobile.position.set(0, 1.58, -d / 2 + 0.05);
  const hang = ['#ffd35c', '#ff8ab8', '#7fd8ff', '#9be27f'];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    mobile.add(at(cyl(0.003, 0.003, 0.2, INK), Math.cos(a) * 0.14, -0.1, Math.sin(a) * 0.14));
    mobile.add(at(sph(0.04, hang[i], 1, 1, 0.5), Math.cos(a) * 0.14, -0.22, Math.sin(a) * 0.14));
  }
  g.add(mobile);
  g.position.set(x, 0, z);
  b.root.add(g);
  b.actors.push((t) => (mobile.rotation.y = t * 0.4));
  addActor(b, sleepingBaby(x, 0.36, z, 0), 'baby');
}

/* ---------- living room ---------- */

function buildLiving(b: RoomBuild) {
  shell(b, { wall: '#fbe3b4', accentWall: '#f4cf8c', floor: tatami(), trim: WOOD });
  // Wooden posts and a transom beam: classic chanoma framing.
  for (const x of [-HALF_W + 0.08, HALF_W - 0.08]) b.root.add(at(rbox(0.14, ROOM_H, 0.14, WOOD, 0.03), x, 0, -HALF_D + 0.06));
  b.root.add(at(rbox(HALF_W * 2, 0.12, 0.1, WOOD, 0.03), 0, 2.2, -HALF_D + 0.05));

  // Shoji window panels on the back wall, right half.
  const sh = new THREE.MeshStandardMaterial({ map: shoji(), emissive: '#fff4d6', emissiveIntensity: 0.15 });
  b.sky.push(sh);
  for (const x of [0.75, 1.75]) b.root.add(at(rbox(0.95, 1.3, 0.06, sh, 0.02), x, 0.75, -HALF_D + 0.04));

  // Hanging scroll.
  frameArt(b, -2.0, 1.25, 0.6, 0.85, '#fffaf0', (g) => {
    g.add(at(sph(0.12, '#e2553f', 1, 1, 0.2), 0, 0.55, 0.04));
    g.add(at(sph(0.16, '#7cc576', 1.6, 0.4, 0.2), 0, 0.2, 0.04));
  });

  // Sofa.
  const sofa = new THREE.Group();
  const s = '#7bb8a6';
  sofa.add(at(rbox(3.0, 0.32, 0.95, s, 0.1), 0, 0.06, 0));
  sofa.add(at(rbox(2.56, 0.14, 0.72, '#8fcab8', 0.07), 0, 0.38, 0.08));
  sofa.add(at(rbox(3.0, 0.62, 0.26, s, 0.12), 0, 0.38, -0.34));
  for (const x of [-1.39, 1.39]) sofa.add(at(rbox(0.22, 0.42, 0.95, s, 0.1), x, 0.32, 0));
  for (const x of [-1.35, 1.35]) for (const z of [-0.38, 0.38]) sofa.add(at(cyl(0.04, 0.03, 0.08, WOOD_DARK), x, 0, z));
  sofa.position.set(-2.0, 0, -2.475);
  b.root.add(sofa);

  // Low table (chabudai).
  b.root.add(at(rbox(1.9, 0.08, 0.9, WOOD, 0.04), -0.3, 0.32, -1.05));
  for (const x of [-1.1, 0.5]) for (const z of [-1.4, -0.7]) b.root.add(at(rbox(0.08, 0.32, 0.08, WOOD_DARK, 0.02), x, 0, z));

  // Low open shelf on the right wall: books below; on top, the radio and the games corner.
  b.root.add(at(rbox(0.75, 1.0, 0.06, WOOD, 0.03), 3.575, 0, -2.3));
  b.root.add(at(rbox(0.07, 1.0, 0.07, WOOD, 0.03), 3.235, 0, -0.17));
  b.root.add(at(rbox(0.06, 1.0, 2.15, '#e8cfa9', 0.02), 3.95, 0, -1.225));
  for (const y of [0, 0.48]) b.root.add(at(rbox(0.75, 0.04, 2.15, WOOD, 0.02), 3.575, y, -1.225));
  b.root.add(at(rbox(0.8, 0.05, 2.2, WOOD_DARK, 0.02), 3.575, 0.95, -1.225));
  for (const [y, z0] of [[0.04, -2.1], [0.52, -1.9]] as const) b.root.add(at(bookRow(14, z0), 3.7, y, 0));
  b.root.add(at(bookRow(4, -1.62), 3.62, 1.0, 0));
  b.root.add(at(gameStack(), 3.55, 1.0, -1.05));

  // Side cabinet on the left wall: the plant and the flowers stand on it.
  b.root.add(at(rbox(0.6, 0.72, 1.5, WOOD_LIGHT, 0.06), -3.6, 0, 0.65));
  for (const z of [0.3, 1.0]) b.root.add(at(rbox(0.04, 0.5, 0.6, '#f7ead6', 0.03), -3.29, 0.1, z));

  // Tea cups wait by the teapot's spot; a second floor cushion sits across the table.
  for (const z of [-0.85, -1.32]) b.root.add(at(teaCup(), -0.45, 0.4, z));
  b.root.add(at(softCushion(0.72, 0.1, 0.72, '#9a6fc4'), -1.75, 0, -1.05));

  rugRect(b, 0.1, 1.4, 4.4, 2.2, '#f6dcb4', '#e2a873');
  andon(b, 3.45, 1.6);

  // Tea and the newspaper, kneeling at the low table; the cat asleep by the lamp.
  addActor(b, teaAndPaper(-1.78, -1.05, 0.1, Math.PI / 2), 'grandpa');
  addActor(b, sleepingCat(3.0, 2.3, 0.4), 'tofu');
}

/* ---------- kitchen ---------- */

function buildKitchen(b: RoomBuild, view: RoomView) {
  shell(b, { wall: '#c9f0dc', accentWall: '#ade6c9', floor: tiles('#fff1d6', '#b8e3bf'), trim: '#d2b48c' });
  // Backsplash tiles.
  b.root.add(at(rbox(5.55, 0.6, 0.03, '#d7efff', 0.01), -1.175, 0.95, -HALF_D + 0.015));
  // Counter run with cupboard doors.
  b.root.add(at(rbox(5.55, 0.88, 0.8, '#fdfaf3', 0.05), -1.175, 0, -2.55));
  b.root.add(at(rbox(5.6, 0.07, 0.84, '#e9c79f', 0.03), -1.175, 0.88, -2.55));
  for (let i = 0; i < 6; i++) {
    const x = -3.6 + i * 0.9;
    b.root.add(at(rbox(0.8, 0.66, 0.03, '#9fd4c0', 0.04), x, 0.1, -2.14));
    b.root.add(at(sph(0.03, '#fffaf2'), x + 0.28, 0.6, -2.12));
  }
  // Sink and stove.
  b.root.add(at(rbox(0.8, 0.02, 0.5, '#c6d3dc', 0.02), -0.4, 0.95, -2.55));
  b.root.add(at(cyl(0.02, 0.02, 0.32, '#c6d3dc'), -0.4, 0.95, -2.85));
  for (const [x, z] of [[-3.45, -2.7], [-3.05, -2.4]] as const) b.root.add(at(torus(0.12, 0.02, INK), x, 0.96, z).rotateX(Math.PI / 2));
  // Open shelf and upper cupboards.
  b.root.add(at(rbox(3.4, 0.06, 0.42, WOOD_LIGHT, 0.02), -1.9, 1.56, -2.75));
  // Dishes with the dishes, jars with the jars.
  b.root.add(at(bowlStack(), -2.8, 1.62, -2.75), at(cupPair(), -1.65, 1.62, -2.75));
  b.root.add(at(spiceJars(2), -1.1, 1.62, -2.75), at(spiceJars(1), -0.3, 1.62, -2.75));
  // Upper cupboards: only from the front; seen from the side they'd cover the shelf below.
  if (view === 'front') for (let i = 0; i < 3; i++) b.root.add(at(rbox(1.1, 0.65, 0.42, '#9fd4c0', 0.05), -3.25 + i * 1.15, 2.05, -2.76));
  windowOnBack(b, 0.75, 1.3, 1.0, 0.85);

  // Fridge.
  b.root.add(at(rbox(1.1, 2.0, 1.05, '#fdfdfb', 0.12), 3.2, 0, -2.425));
  b.root.add(at(rbox(1.0, 0.02, 0.02, '#d9dde2', 0.01), 3.2, 1.25, -1.9));
  b.root.add(at(rbox(0.05, 0.4, 0.06, '#bfc6cf', 0.025), 2.8, 1.45, -1.89));
  b.root.add(at(rbox(0.05, 0.3, 0.06, '#bfc6cf', 0.025), 2.8, 0.75, -1.89));
  // A drawing already stuck on the fridge: papers go up here.
  b.root.add(at(rbox(0.26, 0.32, 0.012, '#ffffff', 0.004), 3.55, 0.82, -1.895));
  b.root.add(at(sph(0.07, '#ff9b6a', 1, 1, 0.15), 3.55, 0.99, -1.88), at(sph(0.06, '#7cc576', 1.4, 0.5, 0.15), 3.55, 0.88, -1.88));
  b.root.add(at(sph(0.03, '#4f8ee0'), 3.55, 1.12, -1.875));

  // Table and stools.
  b.root.add(at(rbox(1.7, 0.06, 1.4, WOOD, 0.04), -2.6, 0.72, 0.25));
  for (const x of [-3.3, -1.9]) for (const z of [-0.3, 0.8]) b.root.add(at(rbox(0.07, 0.72, 0.07, WOOD_DARK, 0.02), x, 0, z));
  for (const x of [-3.0, -2.2]) {
    b.root.add(at(cyl(0.22, 0.22, 0.08, '#f4a76b'), x, 0.46, 1.35));
    for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]] as const)
      b.root.add(at(cyl(0.025, 0.025, 0.46, WOOD_DARK), x + dx, 0, 1.35 + dz));
  }

  // Pots-and-pans cabinet on the right wall: a saucepan on top, cooking tools on the rail above.
  b.root.add(at(rbox(0.65, 1.0, 2.0, WOOD_LIGHT, 0.05), 3.625, 0, 0.8));
  for (const z of [0.3, 1.3]) b.root.add(at(rbox(0.03, 0.8, 0.85, '#9fd4c0', 0.03), 3.29, 0.1, z));
  b.root.add(at(saucepan(), 3.6, 1.0, 1.55, Math.PI / 2));
  b.root.add(at(utensilRail(), HALF_W - 0.04, 1.75, 0.8, -Math.PI / 2));

  // Pet mat with the water bowl already on it.
  rugRect(b, 1.7, -1.55, 1.1, 0.6, '#ffe3a8', '#f4a76b');
  b.root.add(at(cyl(0.15, 0.17, 0.09, '#7fc8a9'), 2.0, 0, -1.55), at(cyl(0.12, 0.12, 0.01, '#9fdcff'), 2.0, 0.08, -1.55));

  // Dinner on the way: Mum whisking at the counter, Dad chopping carrots beside her, the cat by its mat.
  const bx = -1.05;
  b.root.add(at(rbox(0.42, 0.025, 0.28, '#e9c79f', 0.01), bx, 0.95, -2.4));
  b.root.add(at(capsule(0.03, 0.16, '#ff8a3d'), bx - 0.1, 1.005, -2.4).rotateZ(Math.PI / 2));
  for (let i = 0; i < 4; i++) b.root.add(at(cyl(0.028, 0.028, 0.012, '#ff8a3d'), bx + 0.08 + i * 0.045, 0.975, -2.33 - (i % 2) * 0.04));
  b.root.add(at(sph(0.07, '#7cc576', 1, 0.8, 1), bx + 0.27, 1.0, -2.47));
  addActor(b, cook(-2.62, -1.78, Math.PI), 'mum');
  addActor(b, chopper(bx, -1.76, Math.PI), 'dad');
  addActor(b, sittingCat(2.5, -1.35, -0.9), 'mochi');
}

/* ---------- entry ---------- */

function buildEntry(b: RoomBuild) {
  shell(b, { wall: '#ffe2ad', accentWall: '#ffc98a', floor: planks('#dba56a', 'rgba(130,80,40,0.38)') });
  // Genkan stone area and the step up.
  const st = new THREE.MeshStandardMaterial({ map: stone(), roughness: 0.9 });
  const stoneFloor = plane(HALF_W * 2 - 1.6, 1.5, st);
  stoneFloor.rotation.x = -Math.PI / 2;
  stoneFloor.position.set(0.0, 0.004, -HALF_D + 0.75);
  b.root.add(stoneFloor);
  b.root.add(at(rbox(HALF_W * 2 - 1.6, 0.05, 0.12, WOOD_DARK, 0.02), 0, 0, -1.5));

  // Wainscot.
  b.root.add(at(rbox(HALF_W * 2, 0.9, 0.03, '#ead2ad', 0.01), 0, 0, -HALF_D + 0.015));

  // Front door.
  b.root.add(at(rbox(1.42, 2.36, 0.08, WOOD_DARK, 0.04), 0, 0, -HALF_D + 0.03));
  b.root.add(at(rbox(1.2, 2.2, 0.1, '#e98a5a', 0.05), 0, 0, -HALF_D + 0.04));
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#bfe6ff', emissiveIntensity: 0.35 });
  b.sky.push(glass);
  b.root.add(at(rbox(0.7, 0.5, 0.11, glass, 0.04), 0, 1.45, -HALF_D + 0.045));
  b.root.add(at(sph(0.05, '#ffd35c'), 0.45, 1.05, -HALF_D + 0.12));

  // Leash hook.
  b.root.add(at(rbox(0.18, 0.06, 0.08, WOOD_DARK, 0.02), -1.0, 1.43, -HALF_D + 0.04));

  // Low open shoe rack: shoes below, and on top the pairs worn today.
  const sx = -3.575;
  for (const z of [-2.5, -0.53]) b.root.add(at(rbox(0.75, 0.47, 0.06, WOOD, 0.03), sx, 0, z));
  b.root.add(at(rbox(0.75, 0.04, 2.0, WOOD, 0.02), sx, 0, -1.5));
  b.root.add(at(rbox(0.8, 0.05, 2.04, WOOD_DARK, 0.02), sx, 0.42, -1.5));
  for (const [z, c] of [[-2.1, '#e98a5a'], [-1.55, '#5f9ee0'], [-0.95, '#ff8ab8']] as const) b.root.add(at(shoePair(c, 0.8), sx, 0.04, z, Math.PI / 2));
  b.root.add(at(shoePair('#7cc576', 1), sx, 0.47, -1.5, Math.PI / 2));

  // Entry console table.
  b.root.add(at(rbox(1.9, 0.07, 0.65, WOOD, 0.03), 2.65, 0.83, -2.625));
  for (const x of [1.8, 3.5]) b.root.add(at(rbox(0.07, 0.83, 0.55, WOOD_DARK, 0.02), x, 0, -2.625));
  b.root.add(at(rbox(1.6, 0.05, 0.5, WOOD_LIGHT, 0.02), 2.65, 0.3, -2.625));
  // A key dish and a letter tray on the console.
  b.root.add(at(cyl(0.15, 0.12, 0.025, '#5f9ec7'), 2.1, 0.9, -2.6));
  b.root.add(at(rbox(0.56, 0.03, 0.6, '#b07a42', 0.01), 2.65, 0.9, -2.6));
  frameArt(b, 2.65, 1.4, 1.0, 0.7, '#cfe9ff', (g) => {
    g.add(at(sph(0.25, '#ffffff', 1.6, 1, 0.2), 0, 0.1, 0.04));
    g.add(at(sph(0.08, '#ff9b6a', 1, 1, 0.2), 0.25, 0.45, 0.04));
  });

  // Umbrella stand.
  const standMat = new THREE.MeshStandardMaterial({ color: '#5f9ec7', roughness: 0.6, side: THREE.DoubleSide });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.46, 24, 1, true), standMat);
  stand.position.set(1.15, 0.23, -2.6);
  stand.castShadow = true;
  b.root.add(stand, at(cyl(0.15, 0.15, 0.02, '#4a83a8'), 1.15, 0, -2.6));

  // Coat stand.
  const cs = new THREE.Group();
  cs.add(at(cyl(0.04, 0.05, 2.15, WOOD_DARK), 0, 0, 0));
  cs.add(at(sph(0.07, WOOD), 0, 2.15, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const foot = at(rbox(0.06, 0.05, 0.45, WOOD_DARK, 0.02), Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2);
    foot.rotation.y = a;
    cs.add(foot);
  }
  for (const dx of [-0.3, 0.3]) {
    const arm = at(rbox(0.3, 0.04, 0.04, WOOD_DARK, 0.015), dx / 2, 1.76, 0);
    cs.add(arm, at(sph(0.035, WOOD), dx, 1.77, 0));
  }
  cs.position.set(3.3, 0, 1.0);
  b.root.add(cs);

  // Bench.
  b.root.add(at(rbox(0.7, 0.08, 1.6, WOOD, 0.04), -3.4, 0.38, 1.4));
  for (const z of [0.75, 2.05]) b.root.add(at(rbox(0.6, 0.38, 0.08, WOOD_DARK, 0.03), -3.4, 0, z));

  rugRect(b, 0, 0.9, 3.2, 1.9, '#9fd4c0', '#e98a5a');
  // A potted plant by the door.
  b.root.add(at(cyl(0.18, 0.14, 0.36, '#e98a5a'), -1.9, 0, -2.6));
  b.root.add(at(sph(0.28, '#7cc576', 1, 1.2, 1), -1.9, 0.6, -2.6));

  // Sweeping the genkan, and the dog by the bench, hoping for a walk.
  addActor(b, sweeper(0.25, -2.0, -Math.PI / 2), 'grandma');
  addActor(b, sittingDog(-2.85, 2.35, 0.5), 'pochi');
}

export function buildRoom(id: RoomId, theme: BedroomTheme = 'classic', view: RoomView = 'front'): RoomBuild {
  const b = newBuild();
  if (id === 'bedroom') buildBedroom(b, theme, view);
  else if (id === 'living') buildLiving(b);
  else if (id === 'kitchen') buildKitchen(b, view);
  else buildEntry(b);
  // The side camera looks in over the wall on its own side, so that wall stays out.
  if (view === 'side') b.root.traverse((o) => {
    if (o.userData.wallSide === SIDE_CAMERA[id]) o.visible = false;
  });
  return b;
}
