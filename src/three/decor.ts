import * as THREE from 'three';
import type { DecorKind } from '../game/decor';
import { at, capsule, cyl, group, mat, rbox, softBox, sph, torus } from './kit';

const INK = '#3b3340';
const WHITE = '#fffaf2';
const GOLD = '#f4c430';
const glow = (c: string, i = 0.9) => mat(c, { emissive: c, emissiveIntensity: i, rough: 0.5 });

/**
 * One bedroom decoration, standing on y=0 of its own frame and facing +z. They are
 * a little bigger than the tidy-up things: furniture-sized toys that make the room the player's own.
 */
export function makeDecor(kind: DecorKind): THREE.Group {
  const g = buildDecor(kind);
  return group(g);
}

function buildDecor(kind: DecorKind): THREE.Group {
  switch (kind) {
    /* ---------- classic ---------- */
    case 'lantern': {
      const base = cyl(0.16, 0.18, 0.06, '#8a5a36');
      const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => at(cyl(0.018, 0.018, 0.7, '#8a5a36'), sx * 0.12, 0.05, sz * 0.12)));
      const paper = at(rbox(0.26, 0.48, 0.26, glow('#fff1cf', 0.55), 0.03), 0, 0.16, 0);
      const ribs = [0.26, 0.4, 0.54].map((y) => at(rbox(0.275, 0.012, 0.275, '#8a5a36', 0.004), 0, y, 0));
      const cap = at(rbox(0.3, 0.04, 0.3, '#8a5a36', 0.015), 0, 0.64, 0);
      return group(base, ...legs, paper, ...ribs, cap);
    }
    case 'bonsai': {
      const pot = rbox(0.4, 0.14, 0.26, '#3f6fb5', 0.03);
      const soil = at(rbox(0.36, 0.02, 0.22, '#6b4a2f', 0.01), 0, 0.13, 0);
      const trunk = at(cyl(0.025, 0.045, 0.26, '#7a4e2e'), 0, 0.14, 0);
      trunk.rotation.z = 0.25;
      const branch = at(cyl(0.015, 0.025, 0.2, '#7a4e2e'), 0.04, 0.3, 0);
      branch.rotation.z = -1.1;
      const leaves = [
        at(sph(0.11, '#4f9e5b', 1.4, 0.6, 1), -0.07, 0.42, 0),
        at(sph(0.09, '#5fb36a', 1.5, 0.6, 1), 0.14, 0.36, 0.02),
        at(sph(0.08, '#4f9e5b', 1.3, 0.6, 1), 0.02, 0.5, -0.02),
      ];
      return group(pot, soil, trunk, branch, ...leaves);
    }
    case 'daruma': {
      const body = at(sph(0.2, '#e0383b', 1, 1.08, 0.95), 0, 0.2, 0);
      const face = at(sph(0.115, WHITE, 1, 1, 0.5), 0, 0.25, 0.14);
      const eyeL = at(sph(0.024, INK), -0.045, 0.27, 0.19);
      const eyeR = at(sph(0.024, WHITE), 0.045, 0.27, 0.19);
      const ringR = at(torus(0.024, 0.006, INK), 0.045, 0.27, 0.192);
      const brow = at(rbox(0.13, 0.012, 0.02, INK, 0.005), 0, 0.31, 0.18);
      const belly = at(sph(0.06, GOLD, 1.4, 0.5, 0.4), 0, 0.11, 0.17);
      return group(body, face, eyeL, eyeR, ringR, brow, belly);
    }
    case 'bookstack': {
      const colors = ['#4f8ee0', '#e9a23b', '#5cb85c', '#d9534f', '#8e6cc4'];
      const books = colors.map((c, i) => {
        const b = at(rbox(0.36 - i * 0.025, 0.07, 0.26 - i * 0.012, c, 0.012), (i % 2 ? 0.015 : -0.01), i * 0.07, 0, (i - 2) * 0.12);
        return b;
      });
      const pages = colors.map((_, i) => at(rbox(0.33 - i * 0.025, 0.05, 0.23 - i * 0.012, WHITE, 0.008), (i % 2 ? 0.02 : -0.005), i * 0.07 + 0.01, 0.012, (i - 2) * 0.12));
      return group(...books, ...pages);
    }
    case 'luckycat': {
      const body = at(sph(0.16, WHITE, 1, 1.1, 0.9), 0, 0.17, 0);
      const head = at(sph(0.14, WHITE), 0, 0.42, 0.02);
      const earL = at(cyl(0, 0.05, 0.08, WHITE), -0.08, 0.52, 0);
      const earR = at(cyl(0, 0.05, 0.08, WHITE), 0.08, 0.52, 0);
      const paw = at(capsule(0.035, 0.12, WHITE), 0.15, 0.5, 0.05);
      paw.rotation.z = -0.25;
      const collar = at(torus(0.1, 0.018, '#e0383b'), 0, 0.3, 0);
      collar.rotation.x = Math.PI / 2;
      const bell = at(sph(0.03, GOLD), 0, 0.28, 0.11);
      const coin = at(cyl(0.06, 0.06, 0.015, GOLD), -0.05, 0.16, 0.14);
      coin.rotation.x = Math.PI / 2;
      const eyes = [-0.05, 0.05].map((x) => at(sph(0.018, INK), x, 0.44, 0.14));
      return group(body, head, earL, earR, paw, collar, bell, coin, ...eyes);
    }
    case 'kokeshi': {
      const body = cyl(0.09, 0.11, 0.36, '#e65a6c');
      const band = at(cyl(0.092, 0.092, 0.05, GOLD), 0, 0.22, 0);
      const flowers = [0, 1, 2, 3].map((k) => at(sph(0.025, WHITE), Math.cos(k * 1.57) * 0.1, 0.1, Math.sin(k * 1.57) * 0.1));
      const head = at(sph(0.1, '#f8e6d2'), 0, 0.44, 0);
      const hair = at(sph(0.105, INK, 1, 0.75, 1), 0, 0.48, -0.015);
      const eyes = [-0.035, 0.035].map((x) => at(sph(0.012, INK), x, 0.44, 0.095));
      return group(body, band, ...flowers, head, hair, ...eyes);
    }
    /* ---------- princess ---------- */
    case 'castle': {
      const pink = '#f6b3cf';
      const keep = rbox(0.5, 0.36, 0.34, pink, 0.02);
      const towers = [-0.26, 0.26].map((x) => at(cyl(0.09, 0.09, 0.56, '#f9c9de'), x, 0, 0));
      const roofs = [-0.26, 0.26].map((x) => at(cyl(0, 0.12, 0.2, '#9b6fd6'), x, 0.56, 0));
      const mid = at(cyl(0.11, 0.11, 0.2, '#f9c9de'), 0, 0.36, 0);
      const midRoof = at(cyl(0, 0.14, 0.24, '#9b6fd6'), 0, 0.56, 0);
      const door = at(rbox(0.12, 0.17, 0.02, '#a55c8a', 0.05), 0, 0, 0.17);
      const flag = at(rbox(0.07, 0.04, 0.01, GOLD, 0.005), 0.035, 0.84, 0);
      const pole = at(cyl(0.006, 0.006, 0.1, INK), 0, 0.78, 0);
      return group(keep, ...towers, ...roofs, mid, midRoof, door, pole, flag);
    }
    case 'crown': {
      const cushion = softBox(0.38, 0.1, 0.38, '#c94f8a', 0.04, 0.03);
      const tassels = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => at(sph(0.025, GOLD), sx * 0.18, 0.04, sz * 0.18)));
      const band = at(cyl(0.12, 0.12, 0.08, mat(GOLD, { metal: 0.6, rough: 0.3 })), 0, 0.12, 0);
      const spikes = [0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k / 6) * Math.PI * 2;
        return at(cyl(0, 0.035, 0.09, mat(GOLD, { metal: 0.6, rough: 0.3 })), Math.cos(a) * 0.11, 0.2, Math.sin(a) * 0.11);
      });
      const gems = [0, 2, 4].map((k) => {
        const a = (k / 6) * Math.PI * 2 + 0.5;
        return at(sph(0.022, k === 0 ? '#e0383b' : '#4f8ee0'), Math.cos(a) * 0.122, 0.16, Math.sin(a) * 0.122);
      });
      return group(cushion, ...tassels, band, ...spikes, ...gems);
    }
    case 'unicorn': {
      const body = at(capsule(0.12, 0.22, WHITE), 0, 0.3, 0);
      body.rotation.z = Math.PI / 2;
      const legs = [-0.12, 0.12].flatMap((x) => [-0.07, 0.07].map((z) => at(cyl(0.04, 0.04, 0.2, WHITE), x, 0, z)));
      const hooves = legs.map((l) => at(cyl(0.042, 0.042, 0.03, '#d6b4f0'), l.position.x, 0, l.position.z));
      const neck = at(capsule(0.07, 0.12, WHITE), 0.2, 0.44, 0);
      neck.rotation.z = -0.6;
      const head = at(sph(0.1, WHITE, 1.25, 0.9, 0.85), 0.28, 0.54, 0);
      const horn = at(cyl(0, 0.025, 0.14, GOLD), 0.3, 0.62, 0);
      horn.rotation.z = -0.35;
      const mane = [0, 1, 2].map((k) => at(sph(0.05, ['#ff8ab8', '#b28cff', '#7fd8ff'][k]), 0.12 + k * 0.06, 0.5 + k * 0.03, -0.04));
      const tail = at(sph(0.07, '#ff8ab8', 1, 1.4, 1), -0.25, 0.32, 0);
      const eye = at(sph(0.015, INK), 0.33, 0.56, 0.07);
      return group(body, ...legs, ...hooves, neck, head, horn, ...mane, tail, eye);
    }
    case 'heartlamp': {
      const base = cyl(0.13, 0.15, 0.05, '#f9c9de');
      const stem = at(cyl(0.015, 0.015, 0.28, GOLD), 0, 0.05, 0);
      const heart = new THREE.Group();
      const lobeL = at(sph(0.1, glow('#ff7aa8', 0.8)), -0.065, 0, 0);
      const lobeR = at(sph(0.1, glow('#ff7aa8', 0.8)), 0.065, 0, 0);
      const tip = at(cyl(0.14, 0, 0.18, glow('#ff7aa8', 0.8), 4), 0, -0.2, 0);
      tip.rotation.y = Math.PI / 4;
      tip.scale.set(1.1, 1, 0.55);
      heart.add(lobeL, lobeR, tip);
      heart.position.y = 0.5;
      heart.scale.set(1, 1, 0.6);
      return group(base, stem, heart);
    }
    case 'mirror': {
      const foot = cyl(0.12, 0.14, 0.04, GOLD);
      const stem = at(cyl(0.02, 0.025, 0.16, GOLD), 0, 0.04, 0);
      const frame = at(torus(0.16, 0.03, mat(GOLD, { metal: 0.6, rough: 0.3 })), 0, 0.38, 0);
      frame.scale.set(0.8, 1.1, 1);
      const glass = at(sph(0.155, mat('#cdeefc', { metal: 0.3, rough: 0.05 }), 0.8, 1.1, 0.12), 0, 0.38, 0);
      const gem = at(sph(0.03, '#ff7aa8'), 0, 0.58, 0.02);
      return group(foot, stem, frame, glass, gem);
    }
    case 'rosevase': {
      const vase = cyl(0.08, 0.11, 0.24, '#c9e7f6');
      const neck = at(cyl(0.07, 0.06, 0.05, '#c9e7f6'), 0, 0.24, 0);
      const stems = [-0.06, 0, 0.06].map((x, i) => {
        const s = at(cyl(0.008, 0.008, 0.2, '#4f9e5b'), x, 0.26, (i - 1) * 0.02);
        s.rotation.z = -x * 2;
        return s;
      });
      const roses = [
        at(sph(0.06, '#ff5d8f'), -0.08, 0.47, -0.02),
        at(sph(0.065, '#ff8ab8'), 0, 0.5, 0.02),
        at(sph(0.06, '#e0383b'), 0.08, 0.46, 0),
      ];
      return group(vase, neck, ...stems, ...roses);
    }
    /* ---------- space ---------- */
    case 'rocket': {
      const body = at(cyl(0.12, 0.13, 0.5, WHITE), 0, 0.12, 0);
      const nose = at(cyl(0, 0.12, 0.22, '#e0383b'), 0, 0.62, 0);
      const window = at(sph(0.055, mat('#7fd8ff', { emissive: '#7fd8ff', emissiveIntensity: 0.4 }), 1, 1, 0.5), 0, 0.46, 0.115);
      const rim = at(torus(0.056, 0.012, INK), 0, 0.46, 0.12);
      const fins = [0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
        const f = at(rbox(0.04, 0.22, 0.14, '#e0383b', 0.015), Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13);
        f.rotation.y = -a;
        return f;
      });
      const legs = cyl(0.1, 0.14, 0.12, '#9aa7b8');
      return group(body, nose, window, rim, ...fins, legs);
    }
    case 'saturn': {
      const base = cyl(0.12, 0.14, 0.05, '#2c3a70');
      const stem = at(cyl(0.015, 0.015, 0.26, '#9aa7b8'), 0, 0.05, 0);
      const planet = at(sph(0.15, glow('#ffb35c', 0.6)), 0, 0.46, 0);
      const ring = at(torus(0.23, 0.02, glow('#ffe08a', 0.5)), 0, 0.46, 0);
      ring.rotation.x = Math.PI / 2 - 0.4;
      return group(base, stem, planet, ring);
    }
    case 'astronaut': {
      const legs = [-0.06, 0.06].map((x) => at(capsule(0.05, 0.1, WHITE), x, 0.1, 0));
      const boots = [-0.06, 0.06].map((x) => at(rbox(0.1, 0.05, 0.13, '#9aa7b8', 0.02), x, 0, 0.01));
      const body = at(rbox(0.24, 0.24, 0.17, WHITE, 0.07), 0, 0.18, 0);
      const pack = at(rbox(0.2, 0.2, 0.08, '#9aa7b8', 0.03), 0, 0.2, -0.11);
      const badge = at(rbox(0.06, 0.06, 0.01, '#e0383b', 0.01), -0.05, 0.33, 0.085);
      const arms = [-0.15, 0.15].map((x) => {
        const a = at(capsule(0.04, 0.12, WHITE), x, 0.3, 0);
        a.rotation.z = x > 0 ? 0.4 : -0.4;
        return a;
      });
      const helmet = at(sph(0.13, WHITE), 0, 0.52, 0);
      const visor = at(sph(0.1, mat('#2c3a70', { metal: 0.4, rough: 0.15 }), 1.05, 0.8, 0.6), 0, 0.52, 0.06);
      return group(...legs, ...boots, body, pack, badge, ...arms, helmet, visor);
    }
    case 'telescope': {
      const legs = [0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2;
        const l = at(cyl(0.012, 0.012, 0.46, '#8a5a36'), Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
        l.rotation.set(-Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22);
        return l;
      });
      const head = at(sph(0.035, INK), 0, 0.45, 0);
      const tube = at(cyl(0.05, 0.07, 0.5, '#4f6bd8'), 0, 0.45, 0);
      tube.rotation.x = -1.0;
      tube.position.z = -0.03;
      const lens = at(cyl(0.075, 0.075, 0.03, GOLD), 0, 0.64, -0.29);
      lens.rotation.x = -1.0;
      return group(...legs, head, tube, lens);
    }
    case 'moonlamp': {
      const base = rbox(0.24, 0.05, 0.16, '#8a5a36', 0.02);
      const moon = at(sph(0.17, glow('#fff3c4', 0.7)), 0, 0.22, 0);
      const craters = [
        at(sph(0.035, mat('#e9dca6'), 1, 1, 0.3), -0.05, 0.27, 0.15),
        at(sph(0.025, mat('#e9dca6'), 1, 1, 0.3), 0.06, 0.18, 0.15),
        at(sph(0.02, mat('#e9dca6'), 1, 1, 0.3), 0.04, 0.31, 0.14),
      ];
      return group(base, moon, ...craters);
    }
    case 'ufo': {
      const stand = cyl(0.1, 0.12, 0.04, '#2c3a70');
      const rod = at(cyl(0.012, 0.012, 0.18, '#9aa7b8'), 0, 0.04, 0);
      const disc = at(sph(0.26, mat('#b9c6d6', { metal: 0.5, rough: 0.3 }), 1, 0.22, 1), 0, 0.28, 0);
      const dome = at(sph(0.11, mat('#7fd8ff', { emissive: '#7fd8ff', emissiveIntensity: 0.5, opacity: 0.85 })), 0, 0.32, 0);
      const lights = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const a = (k / 8) * Math.PI * 2;
        return at(sph(0.022, glow(k % 2 ? '#ffd35c' : '#ff8ab8', 1)), Math.cos(a) * 0.22, 0.27, Math.sin(a) * 0.22);
      });
      return group(stand, rod, disc, dome, ...lights);
    }

    /* ---------- seasonal: Christmas ---------- */
    case 'xmastree': {
      const pot = cyl(0.14, 0.11, 0.14, '#c0392b');
      const trunk = at(cyl(0.035, 0.035, 0.1, '#7a4e2e'), 0, 0.13, 0);
      const tiers = [
        at(cyl(0, 0.32, 0.34, '#2f8f4e', 24), 0, 0.2, 0),
        at(cyl(0, 0.25, 0.3, '#37a35a', 24), 0, 0.4, 0),
        at(cyl(0, 0.17, 0.26, '#3fb565', 24), 0, 0.58, 0),
      ];
      const star = at(sph(0.06, glow(GOLD, 1.2), 1, 1, 0.45), 0, 0.86, 0);
      const cols = ['#ff5d5d', '#ffd35c', '#7fd8ff', '#ff8ad8', '#ffffff'];
      const baubles = [
        [0.24, 0.27, 0.6], [-0.2, 0.3, 2.2], [0.05, 0.26, 3.9], [0.17, 0.46, 1.4],
        [-0.14, 0.48, 3.1], [0.02, 0.47, 5.2], [0.09, 0.63, 0.4], [-0.08, 0.66, 2.6],
      ].map(([r, y, a], i) => at(sph(0.03, glow(cols[i % cols.length], 0.8)), Math.sin(a) * r, y, Math.cos(a) * r));
      return group(pot, trunk, ...tiers, star, ...baubles);
    }
    case 'snowman': {
      const snow = mat('#fdfdff', { rough: 0.9 });
      const base = at(sph(0.2, snow), 0, 0.18, 0);
      const mid = at(sph(0.15, snow), 0, 0.45, 0);
      const head = at(sph(0.11, snow), 0, 0.66, 0);
      const nose = at(cyl(0, 0.022, 0.1, '#ff8a3d'), 0, 0.66, 0.15);
      nose.rotation.x = Math.PI / 2;
      const eyes = [-0.04, 0.04].map((x) => at(sph(0.016, INK), x, 0.7, 0.095));
      const buttons = [0.4, 0.48].map((y) => at(sph(0.018, INK), 0, y, 0.145));
      const scarf = at(torus(0.1, 0.03, '#e0383b'), 0, 0.565, 0);
      scarf.rotation.x = Math.PI / 2;
      const tail = at(rbox(0.06, 0.16, 0.03, '#e0383b', 0.01), 0.06, 0.42, 0.1);
      tail.rotation.z = 0.2;
      const brim = at(cyl(0.11, 0.11, 0.02, INK), 0, 0.75, 0);
      const hat = at(cyl(0.07, 0.07, 0.13, INK), 0, 0.76, 0);
      const band = at(cyl(0.072, 0.072, 0.025, '#e0383b'), 0, 0.775, 0);
      return group(base, mid, head, nose, ...eyes, ...buttons, scarf, tail, brim, hat, band);
    }
    case 'presents': {
      const box = (w: number, h: number, d: number, c: string, ribbon: string, x: number, y: number, z: number, ry: number) => {
        const g = new THREE.Group();
        g.add(rbox(w, h, d, c, 0.02));
        g.add(at(rbox(w + 0.01, h + 0.01, 0.04, ribbon, 0.005), 0, 0, 0), at(rbox(0.04, h + 0.01, d + 0.01, ribbon, 0.005), 0, 0, 0));
        for (const s of [-1, 1]) {
          const loop = at(torus(0.035, 0.012, ribbon), s * 0.03, h + 0.025, 0);
          loop.rotation.y = Math.PI / 2;
          loop.rotation.z = s * 0.6;
          g.add(loop);
        }
        g.position.set(x, y, z);
        g.rotation.y = ry;
        return g;
      };
      return group(
        box(0.34, 0.24, 0.3, '#e0383b', GOLD, -0.08, 0, 0, 0.1),
        box(0.22, 0.18, 0.22, '#3f9e5f', '#ffffff', 0.2, 0, 0.12, -0.3),
        box(0.18, 0.14, 0.18, '#4f8ee0', '#ff8ad8', -0.06, 0.24, 0.02, 0.5),
      );
    }
    case 'reindeer': {
      const fur = '#a0673f';
      const body = at(capsule(0.11, 0.26, fur), 0, 0.36, 0);
      body.rotation.x = Math.PI / 2;
      const belly = at(sph(0.1, '#f3dcc0', 1.1, 0.7, 1.6), 0, 0.31, 0);
      const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => at(cyl(0.03, 0.025, 0.3, fur), sx * 0.07, 0, sz * 0.15)));
      const hooves = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => at(cyl(0.032, 0.032, 0.03, INK), sx * 0.07, 0, sz * 0.15)));
      const neck = at(cyl(0.05, 0.065, 0.22, fur), 0, 0.42, 0.19);
      neck.rotation.x = 0.5;
      const head = at(sph(0.09, fur, 1, 0.95, 1.2), 0, 0.62, 0.27);
      const nose = at(sph(0.035, glow('#ff4040', 0.9)), 0, 0.6, 0.38);
      const eyes = [-0.045, 0.045].map((x) => at(sph(0.016, INK), x, 0.66, 0.34));
      const antlers = [-1, 1].flatMap((sx) => {
        const main = at(cyl(0.012, 0.016, 0.18, '#7a4e2e'), sx * 0.05, 0.68, 0.24);
        main.rotation.z = -sx * 0.5;
        const tine = at(cyl(0.01, 0.012, 0.08, '#7a4e2e'), sx * 0.1, 0.76, 0.24);
        tine.rotation.z = sx * 0.5;
        return [main, tine];
      });
      const ears = [-1, 1].map((sx) => at(sph(0.03, fur, 1.6, 0.6, 0.8), sx * 0.09, 0.66, 0.22));
      const tail = at(sph(0.035, '#fdfaf5'), 0, 0.42, -0.24);
      return group(body, belly, ...legs, ...hooves, neck, head, nose, ...eyes, ...antlers, ...ears, tail);
    }
    case 'gingerbread': {
      const ginger = '#c27a3e';
      const icing = '#fffaf2';
      const walls = rbox(0.42, 0.26, 0.34, ginger, 0.02);
      const roof = [-1, 1].map((s) => {
        const r = at(rbox(0.27, 0.03, 0.42, ginger, 0.01), s * 0.11, 0.33, 0);
        r.rotation.z = -s * 0.7;
        return r;
      });
      const snow = [-1, 1].map((s) => {
        const r = at(rbox(0.27, 0.02, 0.44, icing, 0.008), s * 0.115, 0.35, 0);
        r.rotation.z = -s * 0.7;
        return r;
      });
      const door = at(rbox(0.09, 0.14, 0.02, '#7a4e2e', 0.01), 0, 0, 0.17);
      const windows = [-0.13, 0.13].map((x) => at(rbox(0.07, 0.07, 0.02, glow('#ffd35c', 0.6), 0.01), x, 0.12, 0.17));
      const cols = ['#ff5d5d', '#5fe08a', '#ff8ad8', '#7fd8ff'];
      const sweets = [-0.16, -0.06, 0.06, 0.16].map((x, i) => at(sph(0.02, cols[i]), x, 0.24, 0.175));
      const trim = at(rbox(0.43, 0.025, 0.35, icing, 0.01), 0, 0.25, 0);
      return group(walls, ...roof, ...snow, door, ...windows, ...sweets, trim);
    }
    case 'candycane': {
      const stand = cyl(0.12, 0.14, 0.05, '#3f9e5f');
      const stripes = Array.from({ length: 9 }, (_, i) => at(cyl(0.035, 0.035, 0.07, i % 2 ? '#e0383b' : WHITE), 0, 0.05 + i * 0.07, 0));
      const hook = at(torus(0.09, 0.035, '#e0383b', Math.PI), 0.09, 0.68, 0);
      const hookWhite = at(torus(0.09, 0.036, WHITE, Math.PI / 4), 0.09, 0.68, 0);
      hookWhite.rotation.z = Math.PI / 3;
      const tip = at(cyl(0.035, 0.035, 0.08, WHITE), 0.18, 0.6, 0);
      const bow = [-1, 1].map((s) => at(sph(0.04, '#3f9e5f', 1.3, 0.8, 0.5), s * 0.045, 0.48, 0.04));
      return group(stand, ...stripes, hook, hookWhite, tip, ...bow);
    }
  }
}
