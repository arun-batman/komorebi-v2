import * as THREE from 'three';
import { at, canvasTexture, capsule, cyl, mat, rbox, sharedMat, sph, torus } from './kit';

/**
 * The family and their pets, busy with their own things while the player tidies up: someone
 * cooking in the kitchen, someone sweeping the entry, tea and the newspaper in the living room.
 * Mum and Dad cook together in the kitchen; otherwise one person and one pet to a room, so it
 * never feels crowded. The baby sleeps in a crib in the bedroom.
 * They are scenery: things can't be dropped on them and are carried over their heads.
 */

/** Advances one character's idle animation; `t` is seconds since the room opened. */
export type Actor = (t: number) => void;

export const SKIN = '#f6cfae';
const INK = '#3b3340';
const BLUSH = '#ff9fa6';

/** Mark something that moves through the air (dust) so it isn't measured as furniture. */
const ghost = <T extends THREE.Object3D>(o: T): T => {
  o.userData.ghost = true;
  return o;
};

interface Limb {
  /** Pivot at the shoulder or hip. */
  upper: THREE.Group;
  /** Pivot at the elbow or knee. */
  lower: THREE.Group;
  /** Hand or foot end, for holding things. */
  end: THREE.Group;
}

export interface Person {
  root: THREE.Group;
  /** Everything above the hips: lean and turn it to move the upper body. */
  torso: THREE.Group;
  head: THREE.Group;
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  eyes: THREE.Mesh[];
}

export interface PersonLook {
  top: string;
  bottom: string;
  hair: string;
  shoes?: string;
  /** Long hair falls to the shoulders; short hair is a cap. */
  long?: boolean;
  /** A bun on top (for the grandmother). */
  bun?: boolean;
  apron?: string;
  glasses?: boolean;
  /** Shorts or a dress: bare lower legs. */
  bareLegs?: boolean;
  /** A skirt flaring from the waist, in this colour. */
  skirt?: string;
  /** A peaked cap, in this colour. */
  cap?: string;
  /** Two pigtails tied with ribbons of this colour. */
  pigtails?: string;
}

const HIP_Y = 0.8;
const THIGH = 0.38;
const SHIN = 0.4;
const UPPER_ARM = 0.27;
const FOREARM = 0.25;

function limb(r: number, upperLen: number, lowerLen: number, upperColor: string, lowerColor: string, endPart: THREE.Object3D): Limb {
  const upper = new THREE.Group();
  const lower = new THREE.Group();
  const end = new THREE.Group();
  upper.add(at(capsule(r, upperLen - r, upperColor), 0, -upperLen / 2, 0));
  lower.position.y = -upperLen;
  lower.add(at(capsule(r * 0.92, lowerLen - r, lowerColor), 0, -lowerLen / 2, 0));
  end.position.y = -lowerLen;
  end.add(endPart);
  lower.add(end);
  upper.add(lower);
  return { upper, lower, end };
}

/** A chunky, toy-like person standing on y=0, facing +z. Pose it by turning the limb pivots. */
export function person(look: PersonLook): Person {
  const root = new THREE.Group();
  const shoe = look.shoes ?? '#5b4a44';

  const foot = () => at(sph(0.07, shoe, 1, 0.6, 1.5), 0, -0.01, 0.04);
  const shin = look.bareLegs ? SKIN : look.bottom;
  const legL = limb(0.07, THIGH, SHIN, look.bottom, shin, foot());
  const legR = limb(0.07, THIGH, SHIN, look.bottom, shin, foot());
  legL.upper.position.set(-0.09, HIP_Y, 0);
  legR.upper.position.set(0.09, HIP_Y, 0);
  root.add(legL.upper, legR.upper);

  const torso = new THREE.Group();
  torso.position.y = HIP_Y - 0.06;
  root.add(torso);
  // Hips and body: a soft barrel, a little flattened front to back.
  const hips = at(sph(0.17, look.bottom, 1.05, 0.55, 0.8), 0, 0.06, 0);
  const body = at(cyl(0.16, 0.18, 0.46, look.top, 20), 0, 0.04, 0);
  body.scale.z = 0.78;
  const shoulders = at(sph(0.165, look.top, 1.25, 0.55, 0.8), 0, 0.48, 0);
  torso.add(hips, body, shoulders);
  if (look.skirt) torso.add(at(cyl(0.17, 0.3, 0.34, look.skirt, 24), 0, -0.24, 0));
  if (look.apron) {
    const apron = at(rbox(0.26, 0.5, 0.02, look.apron, 0.01), 0, -0.04, 0.135);
    const strap = at(torus(0.1, 0.012, look.apron, Math.PI), 0, 0.46, 0.06);
    strap.rotation.x = -0.35;
    // Tied in a bow at the back of the waist.
    const tie = at(torus(0.165, 0.014, look.apron), 0, 0.1, 0);
    tie.rotation.x = Math.PI / 2;
    tie.scale.y = 0.8;
    const bow = [-1, 1].map((sx) => at(sph(0.045, look.apron!, 1.3, 0.8, 0.5), sx * 0.05, 0.1, -0.14));
    torso.add(apron, strap, tie, ...bow);
  }

  const head = new THREE.Group();
  head.position.y = 0.6;
  torso.add(head);
  head.add(at(cyl(0.05, 0.055, 0.08, SKIN), 0, -0.04, 0));
  head.add(at(sph(0.15, SKIN, 1, 1.02, 0.95), 0, 0.15, 0));
  // Hair: a cap over the back and top of the head, with a fringe.
  const hair = at(sph(0.158, look.hair, 1.02, 0.98, 0.98), 0, 0.17, -0.018);
  hair.scale.set(1.02, 0.95, 1);
  head.add(hair, at(sph(0.1, look.hair, 1.4, 0.45, 0.7), 0, 0.26, 0.07));
  if (look.long) head.add(at(sph(0.15, look.hair, 1.05, 1.25, 0.7), 0, 0.06, -0.06));
  if (look.bun) head.add(at(sph(0.07, look.hair), 0, 0.33, -0.05));
  if (look.pigtails) {
    for (const s of [-1, 1]) {
      const tail = at(sph(0.06, look.hair, 0.8, 1.5, 0.8), s * 0.19, 0.08, -0.04);
      tail.rotation.z = s * 0.35;
      head.add(tail, at(sph(0.035, look.pigtails, 1.4, 0.8, 0.8), s * 0.16, 0.18, -0.03));
    }
  }
  if (look.cap) {
    // Sits above the eyebrows: a domed crown, a peak over the fringe and a button on top.
    const crown = at(sph(0.162, look.cap, 1.02, 0.62, 1.02), 0, 0.235, -0.015);
    const peak = at(cyl(0.1, 0.1, 0.018, look.cap, 20), 0, 0.235, 0.135);
    peak.scale.z = 0.75;
    peak.rotation.x = 0.12;
    head.add(crown, peak, at(sph(0.02, '#ffffff'), 0, 0.335, -0.01));
  }
  const eyes = [-0.055, 0.055].map((x) => at(sph(0.019, INK, 1, 1.25, 0.6), x, 0.15, 0.137));
  head.add(...eyes);
  for (const x of [-0.09, 0.09]) head.add(at(sph(0.026, BLUSH, 1.3, 0.8, 0.4), x, 0.1, 0.125));
  head.add(at(torus(0.022, 0.006, '#c4646c', Math.PI), 0, 0.08, 0.142).rotateZ(Math.PI));
  if (look.glasses) {
    for (const x of [-0.055, 0.055]) head.add(at(torus(0.033, 0.006, INK), x, 0.15, 0.142));
    head.add(at(cyl(0.005, 0.005, 0.045, INK), -0.0225, 0.15, 0.144).rotateZ(Math.PI / 2));
  }

  const hand = () => at(sph(0.05, SKIN), 0, 0, 0);
  const armL = limb(0.055, UPPER_ARM, FOREARM, look.top, look.top, hand());
  const armR = limb(0.055, UPPER_ARM, FOREARM, look.top, look.top, hand());
  armL.upper.position.set(-0.22, 0.5, 0);
  armR.upper.position.set(0.22, 0.5, 0);
  torso.add(armL.upper, armR.upper);

  return { root, torso, head, armL, armR, legL, legR, eyes };
}

/** Blinks every few seconds; `seed` keeps everyone from blinking at once. */
export function blink(p: Person, t: number, seed: number) {
  const ph = (t + seed) % 4.2;
  const s = ph < 0.12 ? 0.15 : 1;
  for (const e of p.eyes) e.scale.y = 1.25 * s;
}

const smooth = (x: number) => x * x * (3 - 2 * x);
/** 0 → 1 → 0 over [a, b] with eased ends; 0 outside. */
function pulse(x: number, a: number, b: number) {
  if (x <= a || x >= b) return 0;
  const m = (a + b) / 2;
  return x < m ? smooth((x - a) / (m - a)) : smooth((b - x) / (b - m));
}

/** Kneeling seiza on a floor cushion: knees forward, shins folded back underneath. */
function seiza(p: Person, cushionTop: number) {
  for (const [l, s] of [[p.legL, -1], [p.legR, 1]] as const) {
    l.upper.rotation.set(-1.5, 0, s * 0.06);
    l.lower.rotation.x = 2.95;
  }
  p.root.position.y = cushionTop + 0.16 - HIP_Y;
}

/* ---------- props ---------- */

function teacup() {
  const g = new THREE.Group();
  g.add(at(cyl(0.04, 0.032, 0.065, '#fdf6ea'), 0, 0, 0));
  g.add(at(cyl(0.036, 0.036, 0.004, '#9bc48a'), 0, 0.058, 0));
  return g;
}

let paperTex: THREE.CanvasTexture | null = null;
function newspaperMat() {
  return sharedMat('npc-newspaper', () => {
    paperTex ??= canvasTexture(256, (ctx, s) => {
      ctx.fillStyle = '#f4efe2';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#3b3340';
      ctx.fillRect(s * 0.08, s * 0.07, s * 0.84, s * 0.09);
      ctx.fillStyle = '#9a9aa6';
      for (let c = 0; c < 3; c++)
        for (let r = 0; r < 14; r++) {
          const x = s * (0.08 + c * 0.29);
          const y = s * (0.22 + r * 0.052);
          if (c === 1 && r > 2 && r < 8) continue;
          ctx.fillRect(x, y, s * (0.24 - (r % 4 === 3 ? 0.08 : 0)), s * 0.022);
        }
      ctx.fillStyle = '#c9d8e8';
      ctx.fillRect(s * 0.37, s * 0.37, s * 0.24, s * 0.24);
    });
    return new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.95, side: THREE.DoubleSide });
  });
}

/** An open newspaper: two pages meeting at a fold, held by its bottom corners. */
function newspaper() {
  const g = new THREE.Group();
  const m = newspaperMat();
  const pageGeo = new THREE.PlaneGeometry(0.3, 0.42);
  const left = new THREE.Mesh(pageGeo, m);
  left.position.set(-0.15, 0.21, 0);
  const right = new THREE.Mesh(pageGeo, m);
  right.position.set(0.15, 0.21, 0);
  const lp = new THREE.Group();
  lp.add(left);
  lp.rotation.y = 0.25;
  const rp = new THREE.Group();
  rp.add(right);
  rp.rotation.y = -0.25;
  for (const o of [left, right]) o.castShadow = true;
  g.add(lp, rp);
  return { g, lp, rp };
}

function knife() {
  const g = new THREE.Group();
  g.add(at(rbox(0.025, 0.1, 0.03, '#6b4b2a', 0.01), 0, -0.05, 0));
  g.add(at(rbox(0.008, 0.17, 0.045, '#d9dfe6', 0.004), 0, -0.22, 0.01));
  return g;
}

function whisk() {
  const g = new THREE.Group();
  g.add(at(cyl(0.012, 0.012, 0.1, '#6b4b2a'), 0, -0.05, 0));
  for (let i = 0; i < 3; i++) g.add(at(torus(0.035, 0.004, '#d9dfe6'), 0, -0.14, 0).rotateY((i * Math.PI) / 3).rotateZ(Math.PI / 2));
  return g;
}

function broom() {
  const g = new THREE.Group();
  // Held near the top; the handle runs down to straw bristles on the floor.
  g.add(at(cyl(0.017, 0.017, 1.15, '#c99a6b'), 0, -1.0, 0));
  const head = at(cyl(0.05, 0.16, 0.3, '#e9c46a', 10), 0, -1.3, 0);
  head.scale.z = 0.45;
  g.add(head, at(cyl(0.055, 0.055, 0.04, '#e2553f', 10), 0, -1.04, 0));
  return g;
}

/* ---------- people ---------- */

/** At the counter chopping carrots on a board. Stands on (x, z). */
/** Mum at the counter: a mixing bowl in the crook of one arm, whisking with the other. */
export function cook(x: number, z: number, yaw: number): { obj: THREE.Group; act: Actor } {
  const p = person({ top: '#ef7f6a', bottom: '#5c6f9e', hair: '#4a3328', apron: '#fff7ec', long: true, shoes: '#e2553f' });
  p.root.position.set(x, 0, z);
  p.root.rotation.y = yaw;
  p.torso.rotation.x = 0.08;
  // The bowl rests on the left forearm, held against the tummy.
  p.armL.upper.rotation.set(-0.35, 0, 0.2);
  p.armL.lower.rotation.x = -1.35;
  const bowl = new THREE.Group();
  bowl.add(at(sph(0.13, '#7fc8e6', 1, 0.55, 1), 0, 0, 0), at(cyl(0.115, 0.115, 0.01, '#fff3d1'), 0, 0.045, 0));
  bowl.position.set(-0.08, 0.62, 0.3);
  p.root.add(bowl);
  p.armR.upper.rotation.set(-0.55, 0, -0.25);
  p.armR.lower.rotation.x = -1.2;
  const w = whisk();
  w.rotation.x = 1.9;
  p.armR.end.add(w);
  const act: Actor = (t) => {
    // Little circles round the bowl.
    p.armR.upper.rotation.x = -0.55 + Math.sin(t * 8) * 0.12;
    p.armR.upper.rotation.z = -0.25 + Math.cos(t * 8) * 0.12;
    const look = pulse(t % 9, 5.5, 8);
    p.head.rotation.y = look * 0.7;
    p.head.rotation.x = 0.3 * (1 - look);
    p.torso.rotation.z = Math.sin(t * 1.6) * 0.03;
    blink(p, t, 0.7);
  };
  return { obj: p.root, act };
}

/** Dad at the chopping board beside her, slicing carrots for dinner. */
export function chopper(x: number, z: number, yaw: number): { obj: THREE.Group; act: Actor } {
  const p = person({ top: '#6aa86b', bottom: '#4a4f63', hair: '#2f241e', apron: '#5f8fd6', glasses: true, shoes: '#5b4a44' });
  p.root.position.set(x, 0, z);
  p.root.rotation.y = yaw;
  p.root.scale.setScalar(1.05);
  p.torso.rotation.x = 0.14;
  // Left hand steadies the carrot on the board; right hand chops.
  p.armL.upper.rotation.set(-0.75, 0, 0.25);
  p.armL.lower.rotation.x = -0.9;
  p.armR.upper.rotation.set(-0.6, 0, -0.15);
  p.armR.lower.rotation.x = -1.0;
  const k = knife();
  k.rotation.x = 1.6;
  p.armR.end.add(k);
  const act: Actor = (t) => {
    const chop = Math.max(0, Math.sin(t * 9));
    p.armR.lower.rotation.x = -1.0 - chop * 0.45;
    p.armR.upper.rotation.x = -0.6 - chop * 0.12;
    // Every so often he glances over a shoulder into the room, on his own beat.
    const look = pulse((t + 4) % 11, 6.5, 9);
    p.head.rotation.y = -look * 0.7;
    p.head.rotation.x = 0.25 * (1 - look);
    p.torso.rotation.z = Math.sin(t * 1.3) * 0.025;
    blink(p, t, 2.9);
  };
  return { obj: p.root, act };
}

let zzzTex: THREE.CanvasTexture | null = null;

/** The baby of the family, asleep on their back in the crib: chest rising and falling, Zzz drifting up. */
export function sleepingBaby(x: number, y: number, z: number, yaw: number): { obj: THREE.Group; act: Actor } {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  // Head towards -z on a little pillow; the blanket covers the rest.
  g.add(at(rbox(0.34, 0.05, 0.2, '#ffffff', 0.025), 0, 0, -0.38));
  const head = new THREE.Group();
  head.position.set(0, 0.11, -0.36);
  head.add(at(sph(0.1, SKIN), 0, 0, 0));
  head.add(at(sph(0.1, '#6b4a34', 1.02, 0.55, 1.02), 0, 0.01, -0.025).rotateX(-0.9));
  head.add(at(sph(0.025, '#6b4a34'), 0, 0.06, 0.07));
  // Eyes shut: two short lines, pink cheeks and a dummy.
  for (const sx of [-0.035, 0.035]) head.add(at(sph(0.014, INK, 1.4, 0.3, 0.6), sx, 0.085, 0.02).rotateX(-1.4));
  for (const sx of [-0.06, 0.06]) head.add(at(sph(0.02, BLUSH, 1.2, 0.5, 1), sx, 0.075, 0.05).rotateX(-1.4));
  head.add(at(cyl(0.022, 0.022, 0.01, '#7fd8ff'), 0, 0.1, 0.045));
  g.add(head);
  const body = at(sph(0.15, '#ffe08a', 1, 0.4, 1.7), 0, 0.06, -0.05);
  const blanket = at(rbox(0.44, 0.03, 0.42, '#b8e3ff', 0.015), 0, 0.075, 0.08);
  g.add(body, blanket);
  zzzTex ??= canvasTexture(64, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#7d8fd8';
    ctx.font = `bold ${s * 0.8}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('z', s / 2, s / 2);
  });
  const zs = Array.from({ length: 3 }, (_, i) => {
    const m = new THREE.SpriteMaterial({ map: zzzTex, transparent: true, depthWrite: false });
    const z = ghost(new THREE.Sprite(m));
    z.userData.phase = i / 3;
    g.add(z);
    return z;
  });
  const act: Actor = (t) => {
    const br = Math.sin(t * 2.2);
    body.scale.set(1 + br * 0.03, 0.4 + br * 0.06, 1.7);
    blanket.position.y = 0.075 + br * 0.008;
    head.rotation.z = Math.sin(t * 0.4) * 0.08;
    for (const zz of zs) {
      const ph = (t * 0.35 + (zz.userData.phase as number)) % 1;
      zz.position.set(0.05 + Math.sin(ph * 6) * 0.06, 0.25 + ph * 0.5, -0.36);
      zz.scale.setScalar(0.08 + ph * 0.1);
      (zz.material as THREE.SpriteMaterial).opacity = ph < 0.15 ? ph / 0.15 : 1 - (ph - 0.15) / 0.85;
    }
  };
  return { obj: g, act };
}

/** Sweeping the genkan with a straw broom, swaying side to side, little dust puffs rising. */
export function sweeper(x: number, z: number, yaw: number): { obj: THREE.Group; act: Actor } {
  const g = new THREE.Group();
  const p = person({ top: '#8fc7e8', bottom: '#6b5b4f', hair: '#c8c2c0', bun: true, glasses: true, shoes: '#3d5a80' });
  g.add(p.root);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  p.torso.rotation.x = 0.22;
  p.head.rotation.x = 0.2;
  p.legL.upper.rotation.x = -0.1;
  p.legR.upper.rotation.x = 0.12;
  // Both hands on the handle in front: right hand high, left hand lower.
  const b = broom();
  b.position.set(0, 1.1, 0.3);
  // Leaning forward so the bristles meet the floor in front of the feet.
  b.rotation.x = -0.57;
  const swing = new THREE.Group();
  swing.add(b);
  g.add(swing);
  p.armR.upper.rotation.set(-0.9, 0, -0.3);
  p.armR.lower.rotation.x = -0.5;
  p.armL.upper.rotation.set(-0.7, 0, 0.35);
  p.armL.lower.rotation.x = -0.75;
  const dust = Array.from({ length: 4 }, (_, i) => {
    const m = ghost(sph(0.035, mat('#e8dccb', { opacity: 0.7 }, true)));
    m.castShadow = false;
    m.userData.phase = i / 4;
    g.add(m);
    return m;
  });
  const act: Actor = (t) => {
    const s = Math.sin(t * 2.6);
    swing.rotation.y = s * 0.45;
    swing.rotation.z = -s * 0.08;
    p.torso.rotation.y = s * 0.18;
    p.armR.upper.rotation.z = -0.3 + s * 0.12;
    p.armL.upper.rotation.z = 0.35 + s * 0.12;
    for (const d of dust) {
      const ph = (t * 0.6 + (d.userData.phase as number)) % 1;
      d.position.set(Math.sin(t * 2.6 + ph) * 0.45 + (ph - 0.5) * 0.3, 0.04 + ph * 0.35, 1.0 + ph * 0.1);
      d.scale.setScalar(0.6 + ph * 1.4);
      (d.material as THREE.MeshStandardMaterial).opacity = 0.65 * (1 - ph);
    }
    blink(p, t, 2.1);
  };
  return { obj: g, act };
}

/**
 * Kneeling at the low table with the newspaper in one hand and a cup of tea in the other:
 * reading, sipping now and then, and turning the page.
 */
export function teaAndPaper(x: number, z: number, cushionTop: number, yaw: number): { obj: THREE.Group; act: Actor } {
  const p = person({ top: '#7cb88f', bottom: '#5b5560', hair: '#3a2f2a', glasses: true, shoes: '#ffffff' });
  seiza(p, cushionTop);
  p.root.position.x = x;
  p.root.position.z = z;
  p.root.rotation.y = yaw;
  // Left hand holds the paper up to read.
  p.armL.upper.rotation.set(-1.05, 0, 0.3);
  p.armL.lower.rotation.set(-0.7, 0.4, 0);
  const paper = newspaper();
  paper.g.position.set(-0.12, 0.36, 0.42);
  paper.g.rotation.set(-0.15, 0.3, 0);
  p.torso.add(paper.g);
  // Right hand holds the tea.
  const cup = teacup();
  cup.position.set(0, -0.02, 0.05);
  p.armR.end.add(cup);
  const act: Actor = (t) => {
    const sip = pulse(t % 8, 2, 5.2);
    p.armR.upper.rotation.set(-0.55 - sip * 0.5, 0, -0.15 + sip * 0.25);
    p.armR.lower.rotation.x = -1.1 - sip * 1.0;
    // Keep the cup upright whatever the arm is doing.
    cup.rotation.x = -(p.armR.upper.rotation.x + p.armR.lower.rotation.x);
    // The page turns while the tea is down.
    const turn = pulse((t + 3) % 13, 8.5, 10);
    paper.rp.rotation.y = -0.25 + turn * 1.6;
    paper.g.rotation.z = Math.sin(t * 0.9) * 0.03;
    p.head.rotation.y = 0.25 * (1 - sip) + Math.sin(t * 0.55) * 0.12;
    p.head.rotation.x = 0.12 - sip * 0.2;
    p.torso.rotation.x = 0.04 + Math.sin(t * 1.2) * 0.01;
    blink(p, t, 3.3);
  };
  return { obj: p.root, act };
}

/* ---------- pets ---------- */

function catHead(c: string, stripe: string) {
  const head = new THREE.Group();
  head.add(at(sph(0.1, c, 1.1, 0.95, 1), 0, 0, 0));
  for (const s of [-1, 1]) {
    const ear = at(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.07, 4), mat(c)), s * 0.06, 0.09, -0.01);
    ear.rotation.z = -s * 0.25;
    ear.castShadow = true;
    head.add(ear, at(sph(0.012, INK, 1, 1.3, 0.6), s * 0.038, 0.015, 0.092));
  }
  head.add(at(sph(0.012, '#ff8fa3'), 0, -0.015, 0.1));
  head.add(at(sph(0.04, '#fff6ea', 1.3, 0.8, 0.8), 0, -0.035, 0.07));
  head.add(at(sph(0.03, stripe, 1.6, 0.4, 1), 0, 0.085, 0.0));
  return head;
}

/** A cat sitting up and waiting by its bowl: tail swishing, head tilting. */
export function sittingCat(x: number, z: number, yaw: number, c = '#f2a65a', stripe = '#d9823a'): { obj: THREE.Group; act: Actor } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  g.add(at(sph(0.12, c, 1, 1.25, 1.1), 0, 0.15, -0.02));
  g.add(at(sph(0.08, '#fff6ea', 0.8, 1.1, 0.6), 0, 0.17, 0.06));
  for (const s of [-1, 1]) {
    g.add(at(capsule(0.025, 0.1, c), s * 0.05, 0.07, 0.07));
    g.add(at(sph(0.03, '#fff6ea', 1, 0.6, 1.3), s * 0.05, 0.015, 0.09));
    g.add(at(sph(0.06, c, 0.9, 0.9, 1.2), s * 0.08, 0.06, -0.06));
  }
  const head = catHead(c, stripe);
  head.position.set(0, 0.34, 0.03);
  g.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 0.04, -0.14);
  const tailMesh = at(capsule(0.022, 0.24, c), 0, 0, -0.13);
  tailMesh.rotation.x = Math.PI / 2;
  tail.add(tailMesh);
  g.add(tail);
  const act: Actor = (t) => {
    tail.rotation.y = Math.sin(t * 2.1) * 0.6;
    head.rotation.z = pulse(t % 6, 3, 5) * 0.3;
    head.rotation.y = Math.sin(t * 0.5) * 0.25;
  };
  return { obj: g, act };
}

/** A cat curled up asleep, breathing slowly. */
export function sleepingCat(x: number, z: number, yaw: number, c = '#8a8f99', stripe = '#6b707a'): { obj: THREE.Group; act: Actor } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const body = at(sph(0.17, c, 1.15, 0.55, 0.95), 0, 0.09, 0);
  g.add(body);
  const tail = at(torus(0.17, 0.028, c, Math.PI * 0.9), 0, 0.03, 0);
  tail.rotation.set(-Math.PI / 2, 0, Math.PI * 0.05);
  g.add(tail);
  const head = catHead(c, stripe);
  head.position.set(0.13, 0.1, 0.1);
  head.rotation.set(0.1, 0.9, -0.35);
  // Eyes shut: flatten them into little lines.
  head.children.filter((o) => (o as THREE.Mesh).material === mat(INK)).forEach((o) => o.scale.set(1.3, 0.25, 0.6));
  g.add(head);
  const act: Actor = (t) => {
    const br = Math.sin(t * 1.4);
    body.scale.set(1.15 + br * 0.02, 0.55 + br * 0.03, 0.95 + br * 0.02);
    head.position.y = 0.1 + br * 0.008;
  };
  return { obj: g, act };
}

/** A dog sitting by the door, waiting for a walk: tail wagging, tongue out, head tilting. */
export function sittingDog(x: number, z: number, yaw: number, c = '#d9a066', patch = '#fff1de'): { obj: THREE.Group; act: Actor } {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  g.add(at(sph(0.15, c, 1, 1.3, 1.15), 0, 0.2, -0.04));
  g.add(at(sph(0.1, patch, 0.85, 1.2, 0.6), 0, 0.22, 0.07));
  for (const s of [-1, 1]) {
    g.add(at(capsule(0.032, 0.14, c), s * 0.07, 0.09, 0.09));
    g.add(at(sph(0.04, patch, 1, 0.6, 1.3), s * 0.07, 0.02, 0.12));
    g.add(at(sph(0.08, c, 0.9, 0.9, 1.3), s * 0.1, 0.08, -0.1));
  }
  // Red collar.
  g.add(at(torus(0.075, 0.016, '#e2553f'), 0, 0.36, 0.03).rotateX(Math.PI / 2 - 0.3));
  const head = new THREE.Group();
  head.position.set(0, 0.45, 0.06);
  head.add(at(sph(0.12, c, 1, 0.95, 1), 0, 0, 0));
  head.add(at(sph(0.065, patch, 1, 0.8, 1.2), 0, -0.035, 0.1));
  head.add(at(sph(0.025, INK, 1.2, 0.9, 1), 0, -0.005, 0.175));
  for (const s of [-1, 1]) {
    head.add(at(sph(0.016, INK, 1, 1.2, 0.6), s * 0.05, 0.03, 0.105));
    const ear = at(sph(0.05, '#a8703d', 0.6, 1.3, 0.45), s * 0.11, -0.01, -0.01);
    ear.rotation.z = s * 0.3;
    head.add(ear);
  }
  const tongue = at(sph(0.025, '#ff7f8f', 1, 0.4, 1.4), 0, -0.085, 0.12);
  head.add(tongue);
  g.add(head);
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, -0.2);
  const tailMesh = at(capsule(0.025, 0.14, c), 0, 0.07, -0.04);
  tailMesh.rotation.x = -0.6;
  tail.add(tailMesh);
  g.add(tail);
  const act: Actor = (t) => {
    tail.rotation.z = Math.sin(t * 12) * 0.6;
    head.rotation.z = pulse(t % 5, 2.5, 4.3) * 0.35;
    tongue.position.y = -0.085 + Math.sin(t * 8) * 0.006;
  };
  return { obj: g, act };
}
