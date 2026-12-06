import * as THREE from 'three';
import type { DecorKind } from '../game/decor';
import { makeDecor } from './decor';
import type { Hero } from '../game/hero';
import { HeroRig } from './hero';

const cache = new Map<DecorKind, string>();

/**
 * Pictures of decorations for the tray, drawn from the same 3D models that go in the room.
 * One small renderer draws every missing picture and is then thrown away.
 */
export function decorThumbs(kinds: DecorKind[]): Map<DecorKind, string> {
  const missing = kinds.filter((k) => !cache.has(k));
  if (missing.length) snap(missing.map((kind) => [kind, () => makeDecor(kind), -0.45, 160]), cache);
  return new Map(kinds.map((k) => [k, cache.get(k) ?? '']));
}

const heroCache = new Map<Hero, string>();

/** Portraits of the boy and the girl for the start of the day, from their 3D models. */
export function heroThumbs(): Map<Hero, string> {
  const kinds: Hero[] = ['boy', 'girl'];
  const missing = kinds.filter((k) => !heroCache.has(k));
  if (missing.length)
    snap(
      missing.map((kind) => [
        kind,
        () => {
          const rig = new HeroRig(kind);
          rig.animate(0.3, 0.016, { speed: 0, carrying: false, cheer: 0 });
          return rig.obj;
        },
        0.35,
        320,
        true,
      ]),
      heroCache,
    );
  return new Map(kinds.map((k) => [k, heroCache.get(k) ?? '']));
}

/** Draws each model once with one throwaway renderer and keeps the pictures in `into`. */
function snap<K>(jobs: [K, () => THREE.Object3D, number, number, boolean?][], into: Map<K, string>) {
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#fff6e6', '#d9b98f', 1.8));
    const key = new THREE.DirectionalLight('#fff3dd', 2.2);
    key.position.set(2, 4, 3);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
    for (const [id, make, turn, size, tall = false] of jobs) {
      renderer.setSize(size, size, false);
      const g = make();
      g.rotation.y = turn;
      scene.add(g);
      const box = new THREE.Box3().setFromObject(g);
      const c = box.getCenter(new THREE.Vector3());
      const dims = box.getSize(new THREE.Vector3());
      // Tall things (people) are framed head to toe; the rest fit their whole bounding sphere.
      const d = tall
        ? ((dims.y / 2) * 1.12) / Math.tan(THREE.MathUtils.degToRad(15))
        : (dims.length() / 2 / Math.sin(THREE.MathUtils.degToRad(15))) * 1.02;
      cam.position.copy(c).add(new THREE.Vector3(0, tall ? 0.15 : 0.45, 1).normalize().multiplyScalar(d));
      cam.lookAt(c);
      renderer.render(scene, cam);
      into.set(id, renderer.domElement.toDataURL('image/png'));
      scene.remove(g);
    }
  } catch {
    /* no WebGL for pictures: names only */
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
}
