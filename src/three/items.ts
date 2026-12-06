import * as THREE from 'three';
import type { ItemDef } from '../game/rooms';
import { at, canvasTexture, capsule, cyl, group, mat, pillowShape, rbox, sharedMat, softBox, sph, torus } from './kit';

const INK = '#3b3340';
const WHITE = '#fffaf2';

function pair(make: () => THREE.Object3D, gap: number): THREE.Group {
  const a = make();
  const b = make();
  a.position.x = -gap / 2;
  b.position.x = gap / 2;
  b.rotation.y = 0.12;
  return group(a, b);
}

/** Pillowcase fabric: small animal faces (bunny, bear, kitty, chick) scattered on a pastel ground. */
function kidsPrint(ground: string, trim: string): THREE.MeshStandardMaterial {
  return sharedMat(`kidsPrint|${ground}|${trim}`, () => {
    const tex = canvasTexture(512, (ctx, s) => {
      ctx.fillStyle = ground;
      ctx.fillRect(0, 0, s, s);
      // The top face is wider than deep, so faces are drawn narrow to come out round.
      const sx = 0.66;
      const face = (x: number, y: number, kind: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sx, 1);
        const r = 30;
        const fill = ['#ffffff', '#c98b5a', '#ffb066', '#ffe066'][kind];
        ctx.fillStyle = fill;
        if (kind === 0) {
          // Bunny ears.
          for (const ex of [-12, 12]) {
            ctx.beginPath();
            ctx.ellipse(ex, -36, 8, 22, ex / 60, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffb3c7';
            ctx.beginPath();
            ctx.ellipse(ex, -34, 4, 14, ex / 60, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = fill;
          }
        } else if (kind === 1) {
          for (const ex of [-22, 22]) {
            ctx.beginPath();
            ctx.arc(ex, -22, 11, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (kind === 2) {
          for (const ex of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(ex * 28, -8);
            ctx.lineTo(ex * 20, -40);
            ctx.lineTo(ex * 4, -24);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b3340';
        for (const ex of [-11, 11]) {
          ctx.beginPath();
          ctx.arc(ex, -4, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (kind === 3) {
          ctx.fillStyle = '#ff9b3d';
          ctx.beginPath();
          ctx.moveTo(-6, 5);
          ctx.lineTo(6, 5);
          ctx.lineTo(0, 13);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 6, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(255,120,150,0.55)';
        for (const ex of [-19, 19]) {
          ctx.beginPath();
          ctx.arc(ex, 9, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };
      const cols = 4;
      const rows = 4;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const x = ((i + 0.5 + (j % 2) * 0.5) / cols) * s;
          face(x % s, ((j + 0.55) / rows) * s, (i + j * 2) % 4);
        }
      }
      // Little dots between the faces.
      ctx.fillStyle = trim;
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          ctx.beginPath();
          ctx.arc(((i + (j % 2 ? 0 : 0.5)) / cols) * s + 8, ((j + 0.05) / rows) * s, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  });
}

/**
 * Builds one tidy-able object. Resting items sit on y=0; 'wall' items hang from
 * their origin (a hook or magnet point) and face +z.
 */
export function makeItem(def: ItemDef): THREE.Group {
  const g = buildItem(def);
  // Items read a touch larger than life so they are easy to spot and grab.
  g.scale.setScalar(1.2);
  return group(g);
}

function buildItem(def: ItemDef): THREE.Group {
  const c = def.color;
  const a = def.accent ?? WHITE;
  switch (def.kind) {
    case 'pillow': {
      // A kid's pillow: a printed cover full of little animal faces, puffed up, with a piped seam.
      return group(pillowShape(0.66, 0.2, 0.44, kidsPrint(c, a), a));
    }
    case 'cushion': {
      const p = softBox(0.62, 0.16, 0.42, c, 0.07, 0.06);
      const stripe = at(rbox(0.64, 0.04, 0.1, a, 0.02), 0, 0.06, 0);
      return group(p, stripe);
    }
    case 'plush': {
      const body = at(sph(0.17, c, 1, 1.05, 0.9), 0, 0.18, 0);
      const head = at(sph(0.14, c), 0, 0.42, 0.02);
      const muzzle = at(sph(0.06, a, 1, 0.8, 0.8), 0, 0.4, 0.13);
      const nose = at(sph(0.022, INK), 0, 0.42, 0.18);
      const earL = at(sph(0.05, c), -0.1, 0.53, 0);
      const earR = at(sph(0.05, c), 0.1, 0.53, 0);
      const eyeL = at(sph(0.018, INK), -0.05, 0.46, 0.125);
      const eyeR = at(sph(0.018, INK), 0.05, 0.46, 0.125);
      const tummy = at(sph(0.1, a, 1, 1, 0.5), 0, 0.17, 0.11);
      return group(body, head, muzzle, nose, earL, earR, eyeL, eyeR, tummy);
    }
    case 'folded': {
      const base = rbox(0.6, 0.09, 0.44, c, 0.04);
      const top = at(rbox(0.58, 0.08, 0.42, c, 0.04), 0, 0.09, 0);
      const band = at(rbox(0.12, 0.175, 0.445, a, 0.02), 0.15, 0, 0);
      return group(base, top, band);
    }
    case 'towel': {
      const t = rbox(0.42, 0.07, 0.3, c, 0.03);
      const band = at(rbox(0.43, 0.075, 0.06, a, 0.02), 0, 0, 0.08);
      return group(t, band);
    }
    case 'clock': {
      const body = at(cyl(0.14, 0.14, 0.12, c), 0, 0.16, 0);
      body.rotation.x = Math.PI / 2;
      body.position.set(0, 0.17, -0.06);
      const face = at(cyl(0.115, 0.115, 0.02, WHITE), 0, 0.17, 0.06);
      face.rotation.x = Math.PI / 2;
      const bellL = at(sph(0.06, '#ffd76a'), -0.09, 0.3, 0);
      const bellR = at(sph(0.06, '#ffd76a'), 0.09, 0.3, 0);
      const handA = at(rbox(0.015, 0.08, 0.01, INK, 0.004), 0, 0.17, 0.075);
      const handB = at(rbox(0.06, 0.015, 0.01, INK, 0.004), 0.025, 0.17, 0.075);
      const legL = at(cyl(0.02, 0.02, 0.05, INK), -0.08, 0, 0);
      const legR = at(cyl(0.02, 0.02, 0.05, INK), 0.08, 0, 0);
      return group(body, face, bellL, bellR, handA, handB, legL, legR);
    }
    case 'book': {
      const cover = rbox(0.34, 0.07, 0.46, c, 0.02);
      const pages = at(rbox(0.3, 0.05, 0.43, WHITE, 0.01), 0.025, 0.01, 0);
      const label = at(rbox(0.14, 0.074, 0.1, '#ffe7a8', 0.01), -0.02, 0, -0.08);
      return group(cover, pages, label);
    }
    case 'papers': {
      if (def.orient === 'wall') {
        const sheet = at(rbox(0.36, 0.46, 0.015, c, 0.005), 0, -0.46, 0.0);
        const magnet = at(sph(0.04, def.accent ?? '#e2553f'), 0, -0.04, 0.02);
        const l1 = at(rbox(0.24, 0.02, 0.018, '#9fb4cf', 0.004), 0, -0.18, 0);
        const l2 = at(rbox(0.22, 0.02, 0.018, '#9fb4cf', 0.004), 0, -0.26, 0);
        const l3 = at(rbox(0.18, 0.02, 0.018, '#9fb4cf', 0.004), 0, -0.34, 0);
        return group(sheet, magnet, l1, l2, l3);
      }
      const s1 = rbox(0.4, 0.02, 0.5, c, 0.006);
      const s2 = at(rbox(0.4, 0.02, 0.5, c, 0.006), 0.03, 0.02, 0.02, 0.15);
      const doodle = at(sph(0.07, a, 1, 0.12, 1), -0.05, 0.04, 0.05);
      const doodle2 = at(sph(0.05, '#ff9b6a', 1, 0.12, 1), 0.09, 0.04, -0.1);
      return group(s1, s2, doodle, doodle2);
    }
    case 'globe': {
      const base = cyl(0.13, 0.15, 0.1, '#c98b5a');
      const dome = at(sph(0.15, mat(c, { rough: 0.1, opacity: 0.55 })), 0, 0.22, 0);
      const tree = at(cyl(0.0, 0.06, 0.14, '#4f9e5b'), 0, 0.12, 0);
      const snow = at(sph(0.11, WHITE, 1, 0.25, 1), 0, 0.1, 0);
      return group(base, dome, snow, tree);
    }
    case 'car': {
      const body = at(rbox(0.46, 0.12, 0.24, c, 0.05), 0, 0.06, 0);
      const cab = at(rbox(0.24, 0.12, 0.22, c, 0.05), -0.03, 0.16, 0);
      const win = at(rbox(0.25, 0.08, 0.225, '#bfe6f5', 0.03), -0.03, 0.18, 0);
      const wheels = [-0.14, 0.14].flatMap((x) =>
        [-0.12, 0.12].map((z) => {
          const w = at(cyl(0.06, 0.06, 0.04, INK), x, 0.06, z);
          w.rotation.x = Math.PI / 2;
          w.position.y = 0.06;
          return w;
        }),
      );
      return group(body, cab, win, ...wheels);
    }
    case 'ball': {
      // The bands stand proud of the ball, so it rests on the lowest band.
      const b = at(sph(0.17, c), 0, 0.195, 0);
      const band = at(torus(0.17, 0.025, a), 0, 0.195, 0);
      band.rotation.x = Math.PI / 2;
      const band2 = at(torus(0.17, 0.025, a), 0, 0.195, 0);
      return group(b, band, band2);
    }
    case 'brush': {
      const head = rbox(0.16, 0.07, 0.24, c, 0.035);
      const bristle = at(rbox(0.13, 0.03, 0.2, WHITE, 0.012), 0, 0.07, 0);
      const handle = at(rbox(0.07, 0.05, 0.24, c, 0.025), 0, 0.01, -0.22);
      return group(head, bristle, handle);
    }
    case 'musicbox': {
      const box = rbox(0.36, 0.2, 0.26, c, 0.04);
      const lid = at(rbox(0.38, 0.05, 0.28, a, 0.025), 0, 0.2, 0);
      const heart = at(sph(0.05, '#ff6f91', 1, 0.6, 1), 0, 0.26, 0);
      const crank = at(cyl(0.015, 0.015, 0.1, '#ffd76a'), 0.21, 0.08, 0);
      crank.rotation.z = Math.PI / 2;
      return group(box, lid, heart, crank);
    }
    case 'frame': {
      const f = at(rbox(0.36, 0.3, 0.05, c, 0.03), 0, 0, 0);
      f.rotation.x = -0.18;
      const pic = at(rbox(0.28, 0.22, 0.052, '#9ed2f2', 0.01), 0, 0.04, 0.008);
      pic.rotation.x = -0.18;
      const sun = at(sph(0.04, '#ffd166'), 0.07, 0.2, 0.05);
      const hill = at(sph(0.1, '#7cc576', 1, 0.5, 0.3), -0.04, 0.07, 0.03);
      return group(f, pic, sun, hill);
    }
    case 'slippers': {
      return pair(() => {
        const sole = rbox(0.16, 0.05, 0.32, '#fff3e6', 0.025);
        const top = at(sph(0.09, c, 0.95, 0.6, 1.1), 0, 0.05, 0.06);
        const pom = at(sph(0.035, WHITE), 0, 0.1, 0.12);
        return group(sole, top, pom);
      }, 0.2);
    }
    case 'shoes': {
      return pair(() => {
        const sole = rbox(0.16, 0.05, 0.34, '#f2ede6', 0.025);
        const upper = at(rbox(0.15, 0.1, 0.26, c, 0.05), 0, 0.04, -0.03);
        const toe = at(sph(0.075, c, 1, 0.75, 1), 0, 0.057, 0.1);
        const lace = at(rbox(0.1, 0.02, 0.1, a, 0.01), 0, 0.13, 0.02);
        return group(sole, upper, toe, lace);
      }, 0.2);
    }
    case 'boots': {
      return pair(() => {
        const foot = rbox(0.16, 0.1, 0.32, c, 0.05);
        const shaft = at(rbox(0.15, 0.24, 0.17, c, 0.06), 0, 0.08, -0.07);
        const cuff = at(rbox(0.16, 0.05, 0.18, '#fff3e0', 0.025), 0, 0.3, -0.07);
        return group(foot, shaft, cuff);
      }, 0.2);
    }
    case 'bag': {
      const body = rbox(0.42, 0.38, 0.2, c, 0.08);
      const pocket = at(rbox(0.3, 0.16, 0.06, a, 0.04), 0, 0.05, 0.1);
      const strap = at(torus(0.12, 0.022, c, Math.PI), 0, 0.37, 0);
      return group(body, pocket, strap);
    }
    case 'teapot': {
      const body = at(sph(0.16, c, 1, 0.82, 1), 0, 0.13, 0);
      const lid = at(sph(0.08, c, 1, 0.5, 1), 0, 0.25, 0);
      const knob = at(sph(0.03, '#f3e6c8'), 0, 0.29, 0);
      const spout = at(cyl(0.025, 0.04, 0.16, c), 0.17, 0.08, 0);
      spout.rotation.z = -0.9;
      const handle = at(torus(0.08, 0.02, '#8a5a3c', Math.PI), -0.03, 0.27, 0);
      return group(body, lid, knob, spout, handle);
    }
    case 'cup': {
      const body = cyl(0.1, 0.08, 0.16, c);
      const rim = at(cyl(0.1, 0.1, 0.02, a), 0, 0.14, 0);
      const handle = at(torus(0.05, 0.016, c), 0.11, 0.08, 0);
      return group(body, rim, handle);
    }
    case 'remote': {
      const body = rbox(0.12, 0.05, 0.34, c, 0.025);
      const btn = at(sph(0.025, '#ef5a4f'), 0, 0.045, 0.1);
      const pad = at(rbox(0.06, 0.02, 0.12, '#8f96a3', 0.01), 0, 0.045, -0.04);
      return group(body, btn, pad);
    }
    case 'vase': {
      const body = at(sph(0.12, c, 1, 1.15, 1), 0, 0.14, 0);
      const neck = at(cyl(0.05, 0.06, 0.1, c), 0, 0.24, 0);
      const f1 = at(sph(0.06, a), -0.05, 0.38, 0);
      const f2 = at(sph(0.06, '#ffd166'), 0.06, 0.4, 0.02);
      const stem = at(cyl(0.01, 0.01, 0.1, '#4f9e5b'), 0, 0.3, 0);
      return group(body, neck, stem, f1, f2);
    }
    case 'gamebox': {
      const box = rbox(0.44, 0.1, 0.34, c, 0.03);
      const lid = at(rbox(0.3, 0.104, 0.18, a, 0.02), 0, 0, 0);
      const dot = at(sph(0.04, '#4f8ee0', 1, 0.3, 1), 0.08, 0.1, 0.04);
      return group(box, lid, dot);
    }
    case 'radio': {
      const body = rbox(0.4, 0.24, 0.16, c, 0.05);
      const grill = at(cyl(0.07, 0.07, 0.02, a), -0.08, 0.12, 0.08);
      grill.rotation.x = Math.PI / 2;
      const dial = at(cyl(0.035, 0.035, 0.03, '#fff3d1'), 0.11, 0.12, 0.08);
      dial.rotation.x = Math.PI / 2;
      const ant = at(cyl(0.008, 0.008, 0.22, '#9aa0a6'), 0.14, 0.22, -0.03);
      ant.rotation.z = -0.4;
      return group(body, grill, dial, ant);
    }
    case 'plant': {
      const pot = cyl(0.13, 0.1, 0.18, a);
      const soil = at(cyl(0.12, 0.12, 0.02, '#6b4b2a'), 0, 0.17, 0);
      const leaves = [0, 1, 2, 3, 4].map((i) => {
        const l = at(sph(0.09, c, 0.6, 1.3, 0.6), Math.cos(i * 1.26) * 0.06, 0.3, Math.sin(i * 1.26) * 0.06);
        l.rotation.z = Math.cos(i * 1.26) * 0.5;
        l.rotation.x = -Math.sin(i * 1.26) * 0.5;
        return l;
      });
      return group(pot, soil, ...leaves);
    }
    case 'basket': {
      const b = cyl(0.22, 0.17, 0.2, c);
      const rim = at(torus(0.21, 0.025, '#b07a42'), 0, 0.2, 0);
      rim.rotation.x = Math.PI / 2;
      const y1 = at(sph(0.08, a), -0.07, 0.22, 0.03);
      const y2 = at(sph(0.07, '#8fd3f4'), 0.08, 0.22, -0.04);
      return group(b, rim, y1, y2);
    }
    case 'zabuton': {
      const c1 = softBox(0.6, 0.09, 0.6, c, 0.04, 0.035);
      const tuft = at(sph(0.035, '#ffd76a'), 0, 0.11, 0);
      return group(c1, tuft);
    }
    case 'kettle': {
      const body = cyl(0.13, 0.16, 0.22, c);
      const lid = at(sph(0.1, c, 1, 0.4, 1), 0, 0.21, 0);
      const knob = at(sph(0.03, INK), 0, 0.25, 0);
      const spout = at(cyl(0.025, 0.04, 0.14, c), 0.15, 0.1, 0);
      spout.rotation.z = -0.8;
      const handle = at(torus(0.1, 0.02, INK, Math.PI), 0, 0.24, 0);
      return group(body, lid, knob, spout, handle);
    }
    case 'board': {
      const b = rbox(0.5, 0.05, 0.32, c, 0.03);
      const carrot = at(capsule(0.025, 0.12, '#ff8a3d'), 0.05, 0.075, 0);
      carrot.rotation.z = Math.PI / 2;
      return group(b, carrot);
    }
    case 'ricecooker': {
      const body = rbox(0.34, 0.24, 0.3, c, 0.1);
      const lid = at(sph(0.15, c, 1, 0.35, 0.9), 0, 0.23, 0);
      const panel = at(rbox(0.14, 0.08, 0.02, a, 0.02), 0, 0.07, 0.15);
      return group(body, lid, panel);
    }
    case 'rack': {
      const base = rbox(0.46, 0.05, 0.3, c, 0.02);
      const plates = [-0.12, 0, 0.12].map((x) => {
        const p = at(cyl(0.12, 0.12, 0.02, WHITE), x, 0.15, 0);
        p.rotation.z = Math.PI / 2;
        return p;
      });
      return group(base, ...plates);
    }
    case 'bowl': {
      const b = at(sph(0.17, c, 1, 0.55, 1), 0, 0.094, 0);
      const band = at(torus(0.16, 0.015, a), 0, 0.114, 0);
      band.rotation.x = Math.PI / 2;
      const parts: THREE.Object3D[] = [b, band];
      if (def.id === 'fruit') {
        parts.push(at(sph(0.06, '#ff6b5b'), -0.05, 0.164, 0), at(sph(0.06, '#ffcf3f'), 0.06, 0.164, 0.02), at(sph(0.055, '#7cc576'), 0, 0.184, -0.06));
      }
      return group(...parts);
    }
    case 'plates': {
      const stack = [0, 1, 2].map((i) => at(cyl(0.18, 0.15, 0.03, c), 0, i * 0.035, 0));
      const rim = at(torus(0.165, 0.008, a), 0, 0.1, 0);
      rim.rotation.x = Math.PI / 2;
      return group(...stack, rim);
    }
    case 'jar': {
      const body = cyl(0.1, 0.1, 0.2, mat(c, { rough: 0.25 }));
      const lid = at(cyl(0.105, 0.105, 0.05, '#b07a42'), 0, 0.2, 0);
      const label = at(cyl(0.102, 0.102, 0.08, a), 0, 0.06, 0);
      return group(body, label, lid);
    }
    case 'lunchbox': {
      const box = rbox(0.38, 0.14, 0.26, c, 0.04);
      const lid = at(rbox(0.4, 0.04, 0.28, a, 0.02), 0, 0.14, 0);
      const strap = at(rbox(0.06, 0.2, 0.3, '#4f8ee0', 0.02), 0, 0, 0);
      return group(box, lid, strap);
    }
    case 'cereal': {
      const box = rbox(0.3, 0.4, 0.12, c, 0.02);
      const panel = at(rbox(0.2, 0.18, 0.124, a, 0.02), 0, 0.14, 0);
      const bowl = at(sph(0.05, WHITE, 1, 0.5, 0.2), 0, 0.1, 0.062);
      return group(box, panel, bowl);
    }
    case 'pot': {
      const body = cyl(0.17, 0.16, 0.2, mat(c, { rough: 0.35, metal: 0.4 }));
      const lid = at(sph(0.17, mat(c, { rough: 0.35, metal: 0.4 }), 1, 0.25, 1), 0, 0.2, 0);
      const knob = at(sph(0.03, INK), 0, 0.24, 0);
      const hL = at(rbox(0.06, 0.03, 0.05, INK, 0.012), -0.2, 0.15, 0);
      const hR = at(rbox(0.06, 0.03, 0.05, INK, 0.012), 0.2, 0.15, 0);
      return group(body, lid, knob, hL, hR);
    }
    case 'pan': {
      const p = cyl(0.17, 0.15, 0.06, mat(c, { rough: 0.4, metal: 0.3 }));
      const handle = at(rbox(0.06, 0.04, 0.28, '#8a5a3c', 0.02), 0, 0.02, -0.3);
      return group(p, handle);
    }
    case 'petbowl': {
      const b = cyl(0.17, 0.2, 0.1, c);
      const inner = at(cyl(0.13, 0.13, 0.01, '#c98b5a'), 0, 0.095, 0);
      const bone = at(capsule(0.02, 0.08, WHITE), 0, 0.05, 0.19);
      bone.rotation.z = Math.PI / 2;
      return group(b, inner, bone);
    }
    case 'coat': {
      // A child's hooded coat hanging by its loop: A-line body, sloped shoulders, sleeves at
      // its sides, a toggled front and patch pockets. Hangs from the origin and faces +z.
      const trim = a;
      const depth = 0.45;
      const top = -0.28;
      const hem = -0.88;
      const rAt = (y: number) => 0.19 + 0.08 * ((top - y) / (top - hem));
      const front = (y: number) => rAt(y) * depth;
      const loop = at(torus(0.03, 0.01, INK), 0, -0.03, 0);
      const body = at(cyl(0.19, 0.27, top - hem, c, 28), 0, hem, 0);
      body.scale.z = depth;
      const band = at(cyl(0.272, 0.276, 0.05, trim, 28), 0, hem, 0);
      band.scale.z = depth;
      const shoulders = at(sph(0.2, c, 1.15, 0.5, depth), 0, -0.3, 0);
      const hood = at(sph(0.12, c, 1, 0.95, 0.75), 0, -0.2, -0.05);
      const collar = at(torus(0.085, 0.024, trim), 0, -0.235, 0.0);
      collar.rotation.x = Math.PI / 2;
      collar.scale.y = 0.7;
      const parts: THREE.Object3D[] = [loop, body, band, shoulders, hood, collar];
      for (const sx of [-1, 1]) {
        const sleeve = at(capsule(0.058, 0.34, c), sx * 0.255, -0.5, 0);
        sleeve.rotation.z = sx * 0.1;
        const cuff = at(cyl(0.064, 0.064, 0.05, trim), sx * 0.273, -0.76, 0);
        cuff.rotation.z = sx * 0.1;
        const pocket = at(rbox(0.11, 0.09, 0.02, trim, 0.01), sx * 0.12, -0.78, 0.098);
        pocket.rotation.y = sx * 0.35;
        parts.push(sleeve, cuff, pocket);
      }
      const placket = at(rbox(0.026, top - hem - 0.04, 0.02, trim, 0.008), 0, hem + 0.02, front(hem) - 0.004);
      placket.rotation.x = -Math.atan((front(hem) - front(top)) / (top - hem));
      parts.push(placket);
      for (const y of [-0.42, -0.56, -0.7]) parts.push(at(capsule(0.014, 0.035, '#ffd76a'), 0, y, front(y) + 0.012).rotateZ(Math.PI / 2));
      return group(...parts);
    }
    case 'scarf': {
      const knot = at(sph(0.06, c), 0, -0.06, 0);
      const tailL = at(rbox(0.1, 0.5, 0.04, c, 0.02), -0.05, -0.56, 0);
      const tailR = at(rbox(0.1, 0.44, 0.04, c, 0.02), 0.06, -0.5, 0.01);
      const s1 = at(rbox(0.11, 0.05, 0.045, a, 0.01), -0.05, -0.4, 0);
      const s2 = at(rbox(0.11, 0.05, 0.045, a, 0.01), 0.06, -0.35, 0.01);
      return group(knot, tailL, tailR, s1, s2);
    }
    case 'cap': {
      const dome = at(sph(0.14, c, 1, 0.7, 1), 0, -0.12, 0);
      const brim = at(rbox(0.22, 0.02, 0.14, c, 0.01), 0, -0.13, 0.15);
      const btn = at(sph(0.02, WHITE), 0, -0.02, 0);
      return group(dome, brim, btn);
    }
    case 'keys': {
      const ring = at(torus(0.06, 0.014, '#c9ccd1'), 0, 0.014, 0);
      ring.rotation.x = Math.PI / 2;
      const k1 = at(rbox(0.04, 0.02, 0.18, c, 0.008), 0.05, 0, 0.09, 0.3);
      const k2 = at(rbox(0.04, 0.02, 0.16, '#c9ccd1', 0.008), -0.05, 0, 0.08, -0.4);
      const tag = at(rbox(0.1, 0.03, 0.08, '#ef6a5b', 0.015), 0, 0, -0.09);
      return group(ring, k1, k2, tag);
    }
    case 'umbrella': {
      // Closed and standing point-down, the way it goes in a stand: tip at the bottom,
      // canopy folded above it, crook handle at the top.
      const tip = cyl(0.02, 0.0, 0.1, INK);
      const canopy = at(cyl(0.13, 0.04, 0.62, c), 0, 0.1, 0);
      const band = at(cyl(0.11, 0.115, 0.05, WHITE), 0, 0.52, 0);
      const crown = at(cyl(0.02, 0.13, 0.08, c), 0, 0.72, 0);
      const shaft = at(cyl(0.014, 0.014, 0.22, INK), 0, 0.72, 0);
      const hook = at(torus(0.05, 0.016, '#8a5a3c', Math.PI), 0.05, 0.93, 0);
      return group(canopy, crown, tip, shaft, hook, band);
    }
    case 'leash': {
      const loop = at(torus(0.08, 0.02, c), 0, -0.1, 0);
      const cord = at(rbox(0.04, 0.4, 0.03, c, 0.015), 0, -0.38, 0);
      const clip = at(rbox(0.06, 0.08, 0.04, '#c9ccd1', 0.02), 0, -0.62, 0);
      const collar = at(torus(0.09, 0.025, '#4f8ee0'), 0, -0.75, 0);
      return group(loop, cord, clip, collar);
    }
  }
}
