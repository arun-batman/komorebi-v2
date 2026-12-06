import * as THREE from 'three';
import type { DecorKind } from '../game/decor';
import { makeDecor } from './decor';

const cache = new Map<DecorKind, string>();

/**
 * Pictures of decorations for the tray, drawn from the same 3D models that go in the room.
 * One small renderer draws every missing picture and is then thrown away.
 */
export function decorThumbs(kinds: DecorKind[]): Map<DecorKind, string> {
  const missing = kinds.filter((k) => !cache.has(k));
  if (missing.length) {
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setSize(160, 160, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight('#fff6e6', '#d9b98f', 1.8));
      const key = new THREE.DirectionalLight('#fff3dd', 2.2);
      key.position.set(2, 4, 3);
      scene.add(key);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
      for (const kind of missing) {
        const g = makeDecor(kind);
        g.rotation.y = -0.45;
        scene.add(g);
        const box = new THREE.Box3().setFromObject(g);
        const c = box.getCenter(new THREE.Vector3());
        const r = box.getSize(new THREE.Vector3()).length() / 2;
        const d = r / Math.sin(THREE.MathUtils.degToRad(15)) * 1.02;
        cam.position.copy(c).add(new THREE.Vector3(0, 0.45, 1).normalize().multiplyScalar(d));
        cam.lookAt(c);
        renderer.render(scene, cam);
        cache.set(kind, renderer.domElement.toDataURL('image/png'));
        scene.remove(g);
      }
    } catch {
      /* no WebGL for pictures: the tray shows names only */
    } finally {
      renderer?.dispose();
      renderer?.forceContextLoss();
    }
  }
  return new Map(kinds.map((k) => [k, cache.get(k) ?? '']));
}
