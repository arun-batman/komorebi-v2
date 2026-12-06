import * as THREE from 'three';
import type { Hero } from '../game/hero';
import { blink, person, type Person, type PersonLook } from './npcs';

const LOOKS: Record<Hero, PersonLook> = {
  boy: { top: '#4f8ee0', bottom: '#3d4a63', hair: '#3a2a22', shoes: '#ffffff', bareLegs: true, cap: '#e2553f' },
  girl: { top: '#ff8ab8', bottom: '#ff6f9f', skirt: '#ff6f9f', hair: '#5a3a28', shoes: '#e2553f', bareLegs: true, pigtails: '#ffd35c' },
};

/** Child-sized, with a big friendly head, like the hero of an old handheld game. */
const KID = 0.66;
const HEAD = 1.35;

/** What the hero is doing this frame. */
export interface HeroMotion {
  /** Walking speed, m/s (0 standing). */
  speed: number;
  /** Reaching up for (or holding up) the thing being moved. */
  carrying: boolean;
  /** 0..1 through a little hop of joy after putting something back; 0 otherwise. */
  cheer: number;
}

/** The player's own character: a boy or a girl who walks, carries and cheers. */
export class HeroRig {
  readonly obj: THREE.Group;
  private p: Person;
  private phase = 0;
  private walkAmt = 0;
  private reach = 0;

  constructor(kind: Hero) {
    this.p = person(LOOKS[kind]);
    this.p.head.scale.setScalar(HEAD);
    this.obj = new THREE.Group();
    this.p.root.scale.setScalar(KID);
    this.obj.add(this.p.root);
  }

  /** Poses the rig for this frame. */
  animate(t: number, dt: number, m: HeroMotion) {
    const p = this.p;
    const ease = 1 - Math.exp(-dt * 10);
    this.walkAmt += ((m.speed > 0.05 ? Math.min(1, m.speed / 2.5) : 0) - this.walkAmt) * ease;
    this.reach += ((m.carrying ? 1 : 0) - this.reach) * ease;
    // Faster legs as they speed up, but not a blur at a full dash.
    this.phase += dt * (5 + Math.min(m.speed, 5) * 3.6);
    const w = this.walkAmt;
    const s = Math.sin(this.phase);

    // Legs: a brisk, bouncy stride.
    p.legL.upper.rotation.x = s * 0.7 * w;
    p.legR.upper.rotation.x = -s * 0.7 * w;
    p.legL.lower.rotation.x = Math.max(0, -s) * 0.9 * w;
    p.legR.lower.rotation.x = Math.max(0, s) * 0.9 * w;

    // Arms swing with the stride, or go up to hold the thing overhead.
    const r = this.reach;
    const cheer = Math.sin(Math.PI * m.cheer);
    for (const [arm, side] of [[p.armL, -1], [p.armR, 1]] as const) {
      const swing = -side * s * 0.6 * w;
      const up = -2.7;
      const raise = Math.max(r, cheer);
      arm.upper.rotation.x = swing * (1 - raise) + up * raise;
      arm.upper.rotation.z = side * (-0.12 * (1 - raise) - 0.35 * cheer);
      arm.lower.rotation.x = -0.25 * (1 - raise) - 0.2 * r + Math.sin(t * 14) * 0.25 * cheer;
    }

    p.root.position.y = Math.abs(s) * 0.035 * w + cheer * 0.22;
    p.torso.rotation.x = 0.08 * w - 0.06 * r;
    p.head.rotation.x = -0.25 * r;
    p.torso.scale.y = 1 + Math.sin(t * 2) * 0.008 * (1 - w);
    blink(p, t, 0.4);
  }
}
