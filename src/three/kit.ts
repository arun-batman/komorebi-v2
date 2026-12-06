import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const geoCache = new Map<string, THREE.BufferGeometry>();
const shared = new WeakSet<object>();

/** Cached geometry/material is shared between rooms and must not be disposed with one. */
export const isShared = (o: object) => shared.has(o);
/** Keep something made once at module level from being disposed with a room. */
export const markShared = (o: object) => void shared.add(o);
const matCache = new Map<string, THREE.MeshStandardMaterial>();

function cachedGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    shared.add(g);
    geoCache.set(key, g);
  }
  return g;
}

export interface MatOpts {
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
}

/** Shared soft-plastic/wood material. Pass `unique` when the material will be animated. */
export function mat(color: string, opts: MatOpts = {}, unique = false): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.rough ?? 0.72}|${opts.metal ?? 0}|${opts.emissive ?? ''}|${opts.emissiveIntensity ?? 0}|${opts.opacity ?? 1}`;
  if (!unique) {
    const hit = matCache.get(key);
    if (hit) return hit;
  }
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.72,
    metalness: opts.metal ?? 0,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: (opts.opacity ?? 1) < 1,
    opacity: opts.opacity ?? 1,
  });
  if (!unique) {
    shared.add(m);
    matCache.set(key, m);
  }
  return m;
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, shadows = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = shadows;
  m.receiveShadow = true;
  return m;
}

/** Rounded box whose base sits at y=0 of its own frame, centred in x/z. */
export function rbox(w: number, h: number, d: number, color: string | THREE.Material, r = 0.06): THREE.Mesh {
  const rad = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const key = `rb${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${rad.toFixed(3)}`;
  const geo = cachedGeo(key, () => {
    const g = new RoundedBoxGeometry(w, h, d, 3, Math.max(rad, 0.001));
    g.translate(0, h / 2, 0);
    return g;
  });
  return mesh(geo, typeof color === 'string' ? mat(color) : color);
}

/**
 * A soft cushion or pillow: base flat on y=0 so it sits on a bed or sofa (a fully rounded box
 * only touches along a line and looks like it hovers), with a puffed-up middle on top.
 */
export function softBox(w: number, h: number, d: number, color: string | THREE.Material, r = 0.08, puff = 0.05): THREE.Mesh {
  const rad = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const key = `sb${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${rad.toFixed(3)}|${puff.toFixed(3)}`;
  const geo = cachedGeo(key, () => {
    const g = new RoundedBoxGeometry(w, h, d, 4, Math.max(rad, 0.001));
    g.translate(0, h / 2, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let y = pos.getY(i);
      // Squash the lower rounding so almost the whole underside rests on the surface.
      if (y < h / 2) y *= 0.3 + 0.7 * (y / (h / 2)) ** 2;
      // Puff the top: highest in the middle, falling to the seams.
      const nx = Math.min(1, Math.abs(x) / (w / 2));
      const nz = Math.min(1, Math.abs(z) / (d / 2));
      y += puff * (1 - nx * nx) * (1 - nz * nz) * (y / h);
      pos.setY(i, y);
    }
    g.computeVertexNormals();
    return g;
  });
  return mesh(geo, typeof color === 'string' ? mat(color) : color);
}

/**
 * A bed pillow: plump in the middle and thin at the edges, sides curving in so the corners
 * poke out, with a piped seam around it. Base flat on y=0, centred in x/z.
 */
export function pillowShape(w: number, h: number, d: number, cover: string | THREE.Material, piping: string): THREE.Group {
  const seamY = h * 0.3;
  const pinch = (x: number, z: number): [number, number] => {
    const nx = Math.min(1, Math.abs(x) / (w / 2));
    const nz = Math.min(1, Math.abs(z) / (d / 2));
    return [x * (1 - 0.07 * (1 - nz * nz)), z * (1 - 0.1 * (1 - nx * nx))];
  };
  const geo = cachedGeo(`pl${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`, () => {
    const g = new RoundedBoxGeometry(w, h, d, 8, Math.min(h / 2, d / 2) - 0.001);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x0 = pos.getX(i);
      const z0 = pos.getZ(i);
      const t = pos.getY(i) / (h / 2); // -1 bottom .. 1 top
      const nx = Math.min(1, Math.abs(x0) / (w / 2));
      const nz = Math.min(1, Math.abs(z0) / (d / 2));
      // Fullness: 1 in the middle, about a fifth of it at the seams.
      const full = 0.2 + 0.8 * (1 - nx ** 3) * (1 - nz ** 2.5);
      const y = t >= 0 ? seamY + (h - seamY) * t * full : seamY * (1 + t * Math.min(1, full * 1.6));
      const [x, z] = pinch(x0, z0);
      pos.setXYZ(i, x, Math.max(0, y), z);
    }
    g.computeVertexNormals();
    return g;
  });
  const body = mesh(geo, typeof cover === 'string' ? mat(cover) : cover);
  const tubeGeo = cachedGeo(`plseam${w.toFixed(3)}|${d.toFixed(3)}|${h.toFixed(3)}`, () => {
    const pts: THREE.Vector3[] = [];
    const n = 64;
    for (let i = 0; i < n; i++) {
      // Walk the rounded-rectangle outline at the seam.
      const a = (i / n) * Math.PI * 2;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const px = Math.sign(c) * Math.abs(c) ** 0.25 * (w / 2 - 0.005);
      const pz = Math.sign(sn) * Math.abs(sn) ** 0.25 * (d / 2 - 0.005);
      const [x, z] = pinch(px, pz);
      pts.push(new THREE.Vector3(x, seamY, z));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.012, 6, true);
  });
  return group(body, mesh(tubeGeo, mat(piping)));
}

export function cyl(rTop: number, rBot: number, h: number, color: string | THREE.Material, seg = 24): THREE.Mesh {
  const key = `cy${rTop}|${rBot}|${h}|${seg}`;
  const geo = cachedGeo(key, () => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    g.translate(0, h / 2, 0);
    return g;
  });
  return mesh(geo, typeof color === 'string' ? mat(color) : color);
}

export function sph(r: number, color: string | THREE.Material, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const geo = cachedGeo(`sp${r}`, () => new THREE.SphereGeometry(r, 24, 16));
  const m = mesh(geo, typeof color === 'string' ? mat(color) : color);
  m.scale.set(sx, sy, sz);
  return m;
}

export function capsule(r: number, len: number, color: string | THREE.Material): THREE.Mesh {
  const geo = cachedGeo(`ca${r}|${len}`, () => new THREE.CapsuleGeometry(r, len, 6, 16));
  return mesh(geo, typeof color === 'string' ? mat(color) : color);
}

export function torus(r: number, tube: number, color: string | THREE.Material, arc = Math.PI * 2): THREE.Mesh {
  const geo = cachedGeo(`to${r}|${tube}|${arc}`, () => new THREE.TorusGeometry(r, tube, 12, 32, arc));
  return mesh(geo, typeof color === 'string' ? mat(color) : color);
}

export function plane(w: number, h: number, material: THREE.Material): THREE.Mesh {
  const geo = cachedGeo(`pl${w}|${h}`, () => new THREE.PlaneGeometry(w, h));
  const m = new THREE.Mesh(geo, material);
  m.receiveShadow = true;
  return m;
}

export function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T {
  o.position.set(x, y, z);
  if (ry) o.rotation.y = ry;
  return o;
}

export function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  for (const c of children) g.add(c);
  return g;
}

/** A material built once and kept for every room (e.g. a printed fabric); never disposed with one. */
export function sharedMat(key: string, make: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (!m) {
    m = make();
    shared.add(m);
    if (m.map) shared.add(m.map);
    matCache.set(key, m);
  }
  return m;
}

/** Canvas-drawn texture (tatami weave, wood grain, shoji paper...). */
export function canvasTexture(
  size: number,
  draw: (ctx: CanvasRenderingContext2D, s: number) => void,
  repeat: [number, number] = [1, 1],
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) draw(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}
