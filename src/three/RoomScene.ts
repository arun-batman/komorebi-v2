import * as THREE from 'three';
import { HALF_D, HALF_W, ROOMS, messLayout, type ItemDef, type RoomId } from '../game/rooms';
import { SIDE_CAMERA, buildRoom, type BedroomTheme, type RoomBuild, type RoomView } from './furniture';
import { makeItem } from './items';
import { canvasTexture, isShared } from './kit';
import { heightRange, heightUnder, makeHeightField, type HeightField } from './heightField';
import { makeDecor } from './decor';
import { isSpeaker, type SpeakerId } from '../game/talk';
import type { Hero } from '../game/hero';
import { HeroRig } from './hero';
import { findPath, isOpen, makeWalkGrid, nearestOpen, type WalkGrid } from './walk';
import { BEDROOM_SLOTS, MAX_DECOR, SLOT_CLEARANCE, decorName, findSpot, sameDecor, type DecorKind, type DecorPiece } from '../game/decor';

export interface RoomSceneOpts {
  room: RoomId;
  theme?: BedroomTheme;
  /** The things to put back in this room (a level's share of the room's items). Defaults to all. */
  items?: ItemDef[];
  placed: ReadonlySet<string>;
  lightsOn: boolean;
  /** Whether things can be picked up (off before the clock starts and after it runs out). */
  enabled?: boolean;
  onPlace?: (id: string) => void;
  /** Bedroom decorations to show (Dress the bedroom places them; the tidy-up game shows them). */
  decor?: DecorPiece[];
  /** Dress the bedroom: decorations can be added, moved, turned and taken away. */
  decorEdit?: boolean;
  onDecorChange?: (pieces: DecorPiece[]) => void;
  /** Why a decoration could not go where it was dropped, for the player. */
  onDecorNote?: (text: string) => void;
  /** Someone in the room was tapped: they have something to say. */
  onTalk?: (speaker: SpeakerId) => void;
  /** The player's own character, who walks over to fetch things and carries them home. */
  hero?: Hero;
}

/** One decoration in the room. */
interface DecorRt {
  piece: DecorPiece;
  outer: THREE.Group;
  pick: THREE.Mesh;
  contact: THREE.Mesh;
  radius: number;
  size: THREE.Vector3;
  center: THREE.Vector3;
  tPos: THREE.Vector3;
  held: boolean;
}

type ItemState = 'floor' | 'held' | 'placed';

interface ItemRt {
  /** How far a hanging thing (coat, leash) reaches below its hook point while upright. */
  hang: number;
  def: ItemDef;
  outer: THREE.Group;
  inner: THREE.Group;
  pick: THREE.Mesh;
  state: ItemState;
  floor: { pos: THREE.Vector3; yaw: number; rx: number; rz: number };
  tPos: THREE.Vector3;
  tYaw: number;
  tRx: number;
  tRz: number;
  tScale: number;
  /** Half the item's width on the floor: how far its footprint reaches. */
  radius: number;
  /** The item's own size and centre, unrotated: its contact shadow follows this footprint. */
  size: THREE.Vector3;
  center: THREE.Vector3;
  /** Held over its own ring: free to settle onto (or into) its shelf. */
  snapped: boolean;
  /** Soft dark patch on whatever the item rests on, so it reads as touching it. */
  contact: THREE.Mesh;
}

interface Spark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

const RING_RED = '#e8473c';
const DRAG_START_PX = 7;
const TAU = Math.PI * 2;
/** Stages narrower than this look at the room from the side, so its long side runs down the screen. */
const SIDE_VIEW_BELOW = 0.9;
const viewFor = (aspect: number): RoomView => (aspect < SIDE_VIEW_BELOW ? 'side' : 'front');

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Furniture taller than this (top cupboards, hanging lights) is overhead: things pass under it. */
const OVERHEAD = 2.05;
/** Gap kept between a carried thing and the surface under it. */
const CARRY_GAP = 0.14;
/** How high the hero's raised hands hold a thing: just over their head. */
const HERO_HANDS = 1.18;

/** One soft round shadow texture, shared by every item's contact shadow. */
let contactTex: THREE.Texture | null = null;
function contactTexture() {
  if (!contactTex) {
    contactTex = canvasTexture(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      // Darkest right under the item, fading out just past its edge (the plane is ~1.3× the footprint).
      g.addColorStop(0, 'rgba(60,35,20,0.7)');
      g.addColorStop(0.6, 'rgba(60,35,20,0.55)');
      g.addColorStop(0.8, 'rgba(60,35,20,0.18)');
      g.addColorStop(1, 'rgba(60,35,20,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    });
    contactTex.wrapS = contactTex.wrapT = THREE.ClampToEdgeWrapping;
  }
  return contactTex;
}

/** Turns `from` toward `to` (radians) by at most `rate`, the short way round. */
function turnToward(from: number, to: number, rate: number) {
  const d = ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  return from + Math.max(-rate, Math.min(rate, d));
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry && !isShared(m.geometry)) m.geometry.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mt of mats) {
      if (isShared(mt)) continue;
      const map = (mt as THREE.MeshStandardMaterial).map;
      if (map) map.dispose();
      mt.dispose();
    }
  });
}

export class RoomScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  private scene = new THREE.Scene();
  private build: RoomBuild;
  private heights!: HeightField;
  private roomId: RoomId;
  private theme?: BedroomTheme;
  private view: RoomView;
  private items = new Map<string, ItemRt>();
  private rings = new Map<string, THREE.Group>();
  private sparks: Spark[] = [];
  private raycaster = new THREE.Raycaster();
  private hemi = new THREE.HemisphereLight('#fff6e6', '#d9b98f', 1.5);
  private ambient = new THREE.AmbientLight('#ffffff', 0.35);
  private key = new THREE.DirectionalLight('#fff3dd', 2.3);
  private fill = new THREE.DirectionalLight('#dfeeff', 0.6);
  private moon = new THREE.DirectionalLight('#9fb6ff', 0);
  private dark = 0;
  private lightsOn: boolean;
  private raf = 0;
  private last = performance.now();
  private time = 0;
  private ro: ResizeObserver;
  private width = 1;
  private height = 1;
  private press: { id: string | null; x: number; y: number; moved: boolean; pointerId: number } | null = null;
  private selected: string | null = null;
  private tag: HTMLDivElement;
  private onPlace?: (id: string) => void;
  private enabled: boolean;
  private disposed = false;
  private decor = new Map<string, DecorRt>();
  private decorRoot = new THREE.Group();
  /** Furniture tops only: where decorations can stand. `heights` adds the decorations for tidy-up things. */
  private base!: HeightField;
  /** Furniture meshes, for finding the surface under the pointer. */
  private solids: THREE.Object3D[] = [];
  private decorEdit: boolean;
  private onDecorChange?: (pieces: DecorPiece[]) => void;
  private onDecorNote?: (text: string) => void;
  private onTalk?: (speaker: SpeakerId) => void;
  private hero: {
    rig: HeroRig;
    x: number;
    z: number;
    yaw: number;
    path: [number, number][];
    /** What they are heading for (a carried thing or a ring just filled) and where they stand for it. */
    goal: [number, number] | null;
    stand: [number, number] | null;
    repathIn: number;
    /** A ring to go and look at after putting something back, then a cheer. */
    visit: [number, number] | null;
    cheer: number;
  } | null = null;
  private walk: { grid: WalkGrid; from: HeightField } | null = null;
  /**
   * With a hero in the room the player gives orders, like a strategy game: tap a thing and the
   * hero runs over and picks it up ('fetch'); only then does its ring light up. Holding it
   * ('carry'), a tap on the ring sends them to put it there ('deliver').
   */
  private order: { id: string; phase: 'fetch' | 'carry' | 'deliver' } | null = null;
  /** Where the pointer last pointed while carrying a decoration: the drop target. */
  private dropAt: [number, number] | null = null;
  private dpress: { id: string; isNew: boolean; from: DecorPiece | null; moved: boolean; x: number; y: number; outside: boolean } | null = null;

  constructor(private container: HTMLElement, opts: RoomSceneOpts) {
    this.lightsOn = opts.lightsOn;
    this.dark = opts.lightsOn ? 0 : 1;
    this.onPlace = opts.onPlace;
    this.enabled = opts.enabled ?? true;
    this.decorEdit = !!opts.decorEdit;
    this.onDecorChange = opts.onDecorChange;
    this.onDecorNote = opts.onDecorNote;
    this.onTalk = opts.onTalk;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // Neutral tone mapping keeps the toy colours saturated (ACES greyed them out in daylight).
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = this.renderer.domElement;
    canvas.className = 'room-canvas';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.tag = document.createElement('div');
    this.tag.className = 'focus-tag';
    container.appendChild(this.tag);

    // High and only a little in front, so cast shadows fall under things rather than beside them.
    this.key.position.set(1.2, 10, 3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.camera.left = -7;
    this.key.shadow.camera.right = 7;
    this.key.shadow.camera.top = 7;
    this.key.shadow.camera.bottom = -7;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.008;
    this.key.shadow.radius = 2.5;
    this.fill.position.set(-6, 5, 4);
    this.moon.position.set(-2, 6, 5);
    this.scene.add(this.hemi, this.ambient, this.key, this.fill, this.moon);

    this.roomId = opts.room;
    this.theme = opts.theme;
    const r0 = container.getBoundingClientRect();
    this.view = viewFor(r0.width / Math.max(1, r0.height));
    this.build = buildRoom(opts.room, opts.theme, this.view);
    this.scene.add(this.build.root);
    this.scene.add(this.decorRoot);
    this.measureFurniture();
    if (opts.room === 'bedroom') {
      for (const p of opts.decor ?? []) this.addDecor(p, true);
      this.resettleDecor();
    }
    this.measureWithDecor();
    this.addItems(opts.room, opts.items ?? ROOMS[opts.room].items, opts.placed);
    if (opts.hero && !this.decorEdit) this.addHero(opts.hero);
    this.applyLight();

    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('pointerleave', this.onLeave);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ---------- setup ---------- */

  private addItems(roomId: RoomId, defs: ItemDef[], placed: ReadonlySet<string>) {
    const room = ROOMS[roomId];
    const mess = messLayout(room, defs);
    const pickGeo = new THREE.SphereGeometry(1, 10, 8);
    const pickMat = new THREE.MeshBasicMaterial({ visible: false });
    // Floor spots already used by earlier things, so nudged things don't land on each other.
    const taken: [number, number, number][] = [];
    defs.forEach((def, i) => {
      const inner = makeItem(def);
      const pose = new THREE.Group();
      pose.add(inner);
      const outer = new THREE.Group();
      outer.add(pose);
      // Generous invisible pick volume: thin papers and keys are still easy to grab with a finger.
      const box = new THREE.Box3().setFromObject(inner);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const pick = new THREE.Mesh(pickGeo, pickMat);
      pick.scale.setScalar(Math.max(0.28, Math.max(size.x, size.y, size.z) * 0.62));
      pick.position.copy(center);
      pick.userData.itemId = def.id;
      inner.add(pick);

      const m = { ...mess[i] };
      if (this.decor.size) {
        // Keep the mess off any decorations: nearest bare bit of floor.
        const r = Math.max(0.1, Math.max(size.x, size.z) / 2);
        const clear = (x: number, z: number) =>
          Math.abs(x) < HALF_W - 0.4 &&
          Math.abs(z) < HALF_D - 0.4 &&
          heightUnder(this.base, x, z, r) < 0.04 &&
          [...this.decor.values()].every((d) => Math.hypot(d.piece.x - x, d.piece.z - z) >= d.radius + r + 0.05) &&
          taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) >= tr + r + 0.03);
        const spot = findSpot(m.x, m.z, clear, 3, 0.08);
        if (spot) [m.x, m.z] = spot;
        taken.push([m.x, m.z, r]);
      }
      const wall = def.orient === 'wall';
      // Wall items and the umbrella lie flat when they're left on the floor; everything else
      // stands on its own base, so it sits on the floor rather than teetering on an edge.
      const rx = wall || def.kind === 'umbrella' ? -Math.PI / 2 : 0;
      const rz = 0;
      pose.rotation.set(rx, 0, rz);
      pose.updateMatrixWorld(true);
      // Measure the item itself, not its big invisible pick sphere, or it would hover over the floor.
      inner.remove(pick);
      const lifted = new THREE.Box3().setFromObject(pose);
      inner.add(pick);
      const y = -lifted.min.y + 0.002;
      const rt: ItemRt = {
        hang: def.orient === 'wall' ? Math.max(0, -box.min.y) : 0,
        def,
        outer,
        inner: pose,
        pick,
        state: 'floor',
        floor: { pos: new THREE.Vector3(m.x, y, m.z), yaw: m.yaw, rx, rz },
        tPos: new THREE.Vector3(),
        tYaw: 0,
        tRx: 0,
        tRz: 0,
        tScale: 1,
        radius: Math.max(0.1, Math.max(size.x, size.z) / 2),
        size,
        center,
        snapped: false,
        contact: new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, toneMapped: false }),
        ),
      };
      rt.contact.rotation.x = -Math.PI / 2;
      rt.contact.renderOrder = 1;
      this.scene.add(rt.contact);
      this.items.set(def.id, rt);
      this.scene.add(outer);

      const ring = this.makeRing(def);
      this.rings.set(def.id, ring);
      this.scene.add(ring);

      if (placed.has(def.id)) this.toPlaced(rt, true);
      else this.toFloor(rt, true);
    });
  }

  private makeRing(def: ItemDef): THREE.Group {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshStandardMaterial({ color: RING_RED, emissive: RING_RED, emissiveIntensity: 0.45, roughness: 0.4 });
    const discMat = new THREE.MeshBasicMaterial({ color: RING_RED, transparent: true, opacity: 0.16, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 10, 40), ringMat);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.21, 32), discMat);
    g.add(ring, disc);
    g.userData.ringMat = ringMat;
    this.orientRing(g, def);
    return g;
  }

  /** Floor/shelf rings lie flat; wall rings stand up and turn toward the camera's side. */
  private orientRing(g: THREE.Group, def: ItemDef) {
    const [x, y, z] = def.slot;
    if (def.orient === 'wall') {
      g.rotation.set(0, this.view === 'side' ? SIDE_CAMERA[this.roomId] * (Math.PI / 2) : 0, 0);
      g.position.set(x, y - 0.28, z + 0.12);
    } else {
      g.rotation.set(-Math.PI / 2, 0, 0);
      g.position.set(x, y + 0.02, z);
    }
  }

  private toFloor(rt: ItemRt, snap = false) {
    rt.state = 'floor';
    rt.snapped = false;
    rt.tPos.copy(rt.floor.pos);
    rt.tYaw = rt.floor.yaw;
    rt.tRx = rt.floor.rx;
    rt.tRz = rt.floor.rz;
    rt.tScale = 1;
    this.rings.get(rt.def.id)!.visible = true;
    if (snap) this.snap(rt);
  }

  private toPlaced(rt: ItemRt, snap = false) {
    rt.state = 'placed';
    rt.snapped = false;
    const [x, y, z] = rt.def.slot;
    rt.tPos.set(x, y, z);
    rt.tYaw = rt.def.rotY ?? 0;
    rt.tRx = 0;
    rt.tRz = 0;
    rt.tScale = 1;
    this.rings.get(rt.def.id)!.visible = false;
    if (snap) this.snap(rt);
  }

  private snap(rt: ItemRt) {
    rt.outer.position.copy(rt.tPos);
    rt.outer.rotation.y = rt.tYaw;
    rt.inner.rotation.set(rt.tRx, 0, rt.tRz);
    rt.outer.scale.setScalar(rt.tScale);
  }

  /* ---------- public API ---------- */

  setPlaced(placed: ReadonlySet<string>) {
    // A fresh go (Try again): whatever the hero was doing is forgotten.
    if (placed.size === 0 && this.order) {
      const rt = this.items.get(this.order.id);
      this.order = null;
      if (rt && rt.state === 'held') this.toFloor(rt);
    }
    for (const rt of this.items.values()) {
      if (placed.has(rt.def.id) && rt.state !== 'placed') this.toPlaced(rt);
      if (!placed.has(rt.def.id) && rt.state === 'placed') this.toFloor(rt);
    }
  }

  setLights(on: boolean) {
    this.lightsOn = on;
  }

  /** Turns picking things up on or off; anything in hand goes back to the floor. */
  setEnabled(on: boolean) {
    this.enabled = on;
    // The hero just stands still, holding on to anything in hand, until play resumes.
    if (on || this.hero) return;
    if (this.press?.id) this.release(this.press.id);
    if (this.selected) this.release(this.selected);
    this.press = null;
  }

  setOnPlace(fn?: (id: string) => void) {
    this.onPlace = fn;
  }

  /** Screen position (CSS px, relative to the stage) of a slot or of an item. Used by tests and the name tag. */
  screenOf(id: string, what: 'slot' | 'item'): { x: number; y: number } | null {
    const rt = this.items.get(id);
    if (!rt) return null;
    const v = what === 'slot' ? this.rings.get(id)!.getWorldPosition(new THREE.Vector3()) : rt.pick.getWorldPosition(new THREE.Vector3());
    return this.project(v);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const c = this.renderer.domElement;
    c.removeEventListener('pointerdown', this.onDown);
    c.removeEventListener('pointermove', this.onMove);
    c.removeEventListener('pointerup', this.onUp);
    c.removeEventListener('pointercancel', this.onCancel);
    c.removeEventListener('pointerleave', this.onLeave);
    disposeTree(this.scene);
    this.renderer.dispose();
    c.remove();
    this.tag.remove();
  }

  /* ---------- camera ---------- */

  private resize() {
    const r = this.container.getBoundingClientRect();
    this.width = Math.max(1, Math.round(r.width));
    this.height = Math.max(1, Math.round(r.height));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.domElement.style.width = `${this.width}px`;
    this.renderer.domElement.style.height = `${this.height}px`;
    const view = viewFor(this.width / this.height);
    if (view !== this.view) this.setView(view);
    this.fitCamera();
    this.render();
  }

  /**
   * Frames the whole room — walls, every piece of furniture, the front lip — in the stage.
   * Tall stages look down more steeply so the room uses the height instead of shrinking.
   */
  private fitCamera() {
    const aspect = this.width / this.height;
    const cam = this.camera;
    cam.aspect = aspect;
    const side = this.view === 'side';
    // Front: wide stages look in level-ish, squarer ones look down more. Side: a long lens looking
    // steeply down (about 63° shows the most of a room 3 m tall), so the near edge doesn't splay.
    const t = THREE.MathUtils.clamp((aspect - 0.9) / (1.6 - 0.9), 0, 1);
    cam.fov = side ? 20 : lerp(26, 30, t);
    cam.updateProjectionMatrix();
    const elev = THREE.MathUtils.degToRad(side ? 60 : lerp(48, 27, t));
    const sx = SIDE_CAMERA[this.roomId];
    const dir = side
      ? new THREE.Vector3(sx * Math.cos(elev), Math.sin(elev), 0)
      : new THREE.Vector3(0, Math.sin(elev), Math.cos(elev));
    const pts: THREE.Vector3[] = [];
    for (const x of [-HALF_W - 0.16, HALF_W + 0.16])
      for (const y of [-0.17, 3.02])
        for (const z of [-HALF_D - 0.16, HALF_D + 0.02]) {
          // From the side there is no wall on the camera's side or across the front: only the
          // back wall's near end stands tall there.
          if (side && y > 0 && Math.sign(x) === sx && z > 0) continue;
          pts.push(new THREE.Vector3(x, y, z));
        }
    const target = new THREE.Vector3(0, 1.1, 0);
    const mx = 0.985;
    const my = 0.97;
    const fits = (d: number) => {
      cam.position.copy(target).addScaledVector(dir, d);
      cam.lookAt(target);
      cam.updateMatrixWorld(true);
      return pts.every((p) => {
        const v = p.clone().project(cam);
        return Math.abs(v.x) <= mx && Math.abs(v.y) <= my && v.z < 1;
      });
    };
    let d = 20;
    for (let iter = 0; iter < 4; iter++) {
      let lo = 3;
      let hi = 120;
      for (let k = 0; k < 28; k++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) hi = mid;
        else lo = mid;
      }
      d = hi;
      fits(d);
      // Centre the projected room so the spare margin is split evenly.
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of pts) {
        const v = p.clone().project(cam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x);
        y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      if (Math.abs(cx) < 0.002 && Math.abs(cy) < 0.002) break;
      const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * d;
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      target.addScaledVector(right, cx * halfH * aspect).addScaledVector(up, cy * halfH);
    }
    fits(d);
  }

  /** Maps the furniture tops once per build by looking straight down from just under the overhead things. */
  private measureFurniture() {
    this.build.root.updateMatrixWorld(true);
    const solids: THREE.Object3D[] = [];
    this.build.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.wallSide && !o.userData.ghost) solids.push(o);
    });
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3();
    ray.far = OVERHEAD + 0.5;
    this.heights = makeHeightField(-HALF_W, -HALF_D, HALF_W, HALF_D, 0.1, (x, z) => {
      ray.set(from.set(x, OVERHEAD, z), down);
      const hit = ray.intersectObjects(solids, false)[0];
      return hit ? hit.point.y : 0;
    });
    this.base = this.heights;
    this.solids = solids;
  }

  /** In the tidy-up game decorations are furniture too: things are carried over them, never through. */
  private measureWithDecor() {
    if (this.decorEdit || !this.decor.size) return;
    const solids: THREE.Object3D[] = [];
    this.build.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && !o.userData.wallSide && !o.userData.ghost) solids.push(o);
    });
    for (const d of this.decor.values()) {
      d.outer.updateMatrixWorld(true);
      d.outer.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o !== d.pick) solids.push(o);
      });
    }
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3();
    ray.far = OVERHEAD + 0.5;
    this.heights = makeHeightField(-HALF_W, -HALF_D, HALF_W, HALF_D, 0.1, (x, z) => {
      ray.set(from.set(x, OVERHEAD, z), down);
      const hit = ray.intersectObjects(solids, false)[0];
      return hit ? hit.point.y : 0;
    });
  }

  /** Height a thing must be carried at to clear whatever is under its footprint. */
  private carryHeight(rt: ItemRt, x: number, z: number) {
    // Hanging things are held upright by their hook point, so lift them by their length too.
    const hang = rt.state === 'held' ? rt.hang * rt.tScale : 0;
    return heightUnder(this.heights, x, z, rt.radius * 1.12) + CARRY_GAP + hang;
  }

  /** Rebuilds the furniture for the other camera (a phone turned on its side) and turns wall rings to face it. */
  private setView(view: RoomView) {
    this.view = view;
    this.scene.remove(this.build.root);
    disposeTree(this.build.root);
    this.build = buildRoom(this.roomId, this.theme, view);
    this.scene.add(this.build.root);
    this.measureFurniture();
    this.measureWithDecor();
    for (const [id, ring] of this.rings) this.orientRing(ring, this.items.get(id)!.def);
    this.applyLight();
  }

  private project(v: THREE.Vector3) {
    this.camera.updateMatrixWorld();
    const p = v.clone().project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  /* ---------- input ---------- */

  private local(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private rayFrom(x: number, y: number) {
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(new THREE.Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1), this.camera);
    return this.raycaster;
  }

  private hitItem(x: number, y: number): string | null {
    const picks = [...this.items.values()].filter((r) => r.state !== 'placed').map((r) => r.pick);
    const hits = this.rayFrom(x, y).intersectObjects(picks, false);
    return hits.length ? (hits[0].object.userData.itemId as string) : null;
  }

  /** The person or pet under the pointer, if they have something to say. */
  private hitSpeaker(x: number, y: number): SpeakerId | null {
    if (!this.onTalk) return null;
    const picks: THREE.Object3D[] = [];
    for (const o of this.build.root.children) if (o.userData.speaker) picks.push(o);
    if (!picks.length) return null;
    const id = this.rayFrom(x, y).intersectObjects(picks, false)[0]?.object.userData.speaker;
    return isSpeaker(id) ? id : null;
  }

  private dropTolerance() {
    return Math.max(46, Math.min(this.width, this.height) * 0.075);
  }

  private nearSlot(id: string, x: number, y: number) {
    const s = this.screenOf(id, 'slot');
    return !!s && Math.hypot(s.x - x, s.y - y) <= this.dropTolerance();
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.decorEdit) return this.decorDown(e);
    const { x, y } = this.local(e);
    const id = this.enabled ? this.hitItem(x, y) : null;
    // Nothing in hand and no thing under the finger: maybe someone to talk to.
    if (!id && !this.selected) {
      const who = this.hitSpeaker(x, y);
      if (who) return this.onTalk?.(who);
    }
    if (!this.enabled) return;
    if (this.hero) return this.command(id, x, y);
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.press = { id, x, y, moved: false, pointerId: e.pointerId };
    if (!id && this.selected) {
      // Second tap of tap-to-place: drop the selected item on its ring.
      const sel = this.selected;
      if (this.nearSlot(sel, x, y)) this.place(sel);
      else this.release(sel);
      this.press = null;
    }
  };

  private onMove = (e: PointerEvent) => {
    if (this.decorEdit) return this.decorMove(e);
    const { x, y } = this.local(e);
    if (!this.press) {
      const item = this.enabled && this.hitItem(x, y);
      const ring = this.enabled && this.order?.phase === 'carry' && this.nearSlot(this.order.id, x, y);
      const grab = this.hero ? 'pointer' : 'grab';
      this.renderer.domElement.style.cursor = item ? grab : ring || (!this.selected && this.hitSpeaker(x, y)) ? 'pointer' : 'default';
      return;
    }
    if (!this.press.id) return;
    if (!this.press.moved && Math.hypot(x - this.press.x, y - this.press.y) > DRAG_START_PX) {
      this.press.moved = true;
      if (this.selected && this.selected !== this.press.id) this.release(this.selected);
      this.hold(this.press.id);
    }
    if (this.press.moved) this.dragTo(this.press.id, x, y);
  };

  private onUp = (e: PointerEvent) => {
    if (this.decorEdit) return this.decorUp(e);
    const p = this.press;
    this.press = null;
    if (!p || !p.id) return;
    const { x, y } = this.local(e);
    if (p.moved) {
      if (this.nearSlot(p.id, x, y)) this.place(p.id);
      else this.release(p.id);
    } else {
      // Tap: pick it up (or put it down if it was already in hand).
      if (this.selected === p.id) this.release(p.id);
      else {
        if (this.selected) this.release(this.selected);
        this.hold(p.id);
        this.selected = p.id;
      }
    }
  };

  private onCancel = () => {
    if (this.dpress) {
      this.dropDecor(this.dpress, null);
      this.dpress = null;
    }
    if (this.press?.id && this.press.moved) this.release(this.press.id);
    this.press = null;
  };

  private onLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !this.press) this.renderer.domElement.style.cursor = 'default';
  };

  /** A tap while the hero is in the room: an order for them, not a grab. */
  private command(id: string | null, x: number, y: number) {
    const o = this.order;
    // Holding something: a tap on (or near) its ring sends them to put it back there.
    if (o && o.phase !== 'fetch' && this.nearSlot(o.id, x, y)) {
      o.phase = 'deliver';
      return;
    }
    if (!id) {
      if (!o) {
        const who = this.hitSpeaker(x, y);
        if (who) this.onTalk?.(who);
      }
      return;
    }
    if (o?.id === id) return;
    // Changing their mind: put down what's in hand right where they stand, and go for the new one.
    if (o) this.putDown(o.id);
    this.order = { id, phase: 'fetch' };
    const rt = this.items.get(id)!;
    rt.tScale = 1.12;
  }

  /** The hero lets go of a thing: it lands on the floor in front of them (or goes back to its spot). */
  private putDown(id: string) {
    const rt = this.items.get(id);
    const h = this.hero;
    if (this.order?.id === id) this.order = null;
    if (!rt || rt.state === 'placed') return;
    if (rt.state === 'held' && h) {
      const grid = this.walkGrid();
      const fx = h.x + Math.sin(h.yaw) * 0.35;
      const fz = h.z + Math.cos(h.yaw) * 0.35;
      const [x, z] = isOpen(grid, fx, fz) ? [fx, fz] : [h.x, h.z];
      rt.floor.pos.set(x, heightUnder(this.heights, x, z, rt.radius * 0.7), z);
      rt.floor.rx = rt.floor.rz = 0;
    }
    this.toFloor(rt);
  }

  private hold(id: string) {
    const rt = this.items.get(id);
    if (!rt || rt.state === 'placed') return;
    rt.state = 'held';
    rt.tPos.set(rt.floor.pos.x, Math.max(rt.floor.pos.y + 0.4, this.carryHeight(rt, rt.floor.pos.x, rt.floor.pos.z)), rt.floor.pos.z);
    rt.tRx = 0;
    rt.tRz = 0;
    rt.tYaw = rt.def.rotY ?? 0;
    rt.tScale = 1.12;
    this.renderer.domElement.style.cursor = 'grabbing';
  }

  private dragTo(id: string, x: number, y: number) {
    const rt = this.items.get(id);
    if (!rt) return;
    rt.snapped = this.nearSlot(id, x, y);
    if (rt.snapped) {
      const [sx, sy, sz] = rt.def.slot;
      rt.tPos.set(sx, sy + 0.12, sz);
      return;
    }
    // Carry it at the height of whatever is under it, so it goes over the bed, never through it.
    // The finger points at the thing itself, so find where the pointer ray meets that height.
    const ray = this.rayFrom(x, y).ray;
    const hit = new THREE.Vector3();
    let h = this.carryHeight(rt, rt.tPos.x, rt.tPos.z);
    for (let i = 0; i < 3; i++) {
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -h);
      if (!ray.intersectPlane(plane, hit)) return;
      hit.x = THREE.MathUtils.clamp(hit.x, -HALF_W + 0.4, HALF_W - 0.4);
      hit.z = THREE.MathUtils.clamp(hit.z, -HALF_D + 0.4, HALF_D - 0.2);
      const next = this.carryHeight(rt, hit.x, hit.z);
      if (Math.abs(next - h) < 0.01) break;
      h = next;
    }
    rt.tPos.set(hit.x, h, hit.z);
  }

  private release(id: string) {
    const rt = this.items.get(id);
    if (this.selected === id) this.selected = null;
    if (rt && rt.state === 'held') this.toFloor(rt);
    this.renderer.domElement.style.cursor = 'default';
  }

  private place(id: string) {
    const rt = this.items.get(id);
    if (this.selected === id) this.selected = null;
    if (!rt) return;
    this.toPlaced(rt);
    if (this.hero) this.hero.visit = [rt.def.slot[0], rt.def.slot[2]];
    rt.outer.scale.setScalar(1.25);
    this.burst(new THREE.Vector3(...rt.def.slot));
    this.renderer.domElement.style.cursor = 'default';
    this.onPlace?.(id);
  }

  private burst(at: THREE.Vector3) {
    const colors = ['#ffd35c', '#ff8ab8', '#7fd8ff', '#9be27f'];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: colors[i % 4], transparent: true }));
      m.position.copy(at).add(new THREE.Vector3(0, 0.25, 0));
      const a = (i / 14) * Math.PI * 2;
      this.sparks.push({ mesh: m, vel: new THREE.Vector3(Math.cos(a) * 1.4, 1.6 + (i % 3) * 0.4, Math.sin(a) * 1.4), life: 0.7 });
      this.scene.add(m);
    }
  }

  /* ---------- the player's character ---------- */

  /** Open floor for a child to walk on, remade whenever the furniture is measured again. */
  private walkGrid(): WalkGrid {
    if (!this.walk || this.walk.from !== this.heights) this.walk = { grid: makeWalkGrid(this.heights, 0.17, 0.25), from: this.heights };
    return this.walk.grid;
  }

  /** The hero starts near the front of the room, on open floor, clear of the mess. */
  private addHero(kind: Hero) {
    const grid = this.walkGrid();
    const floorItems = [...this.items.values()].filter((r) => r.state === 'floor');
    const clear = (x: number, z: number) =>
      isOpen(grid, x, z) && floorItems.every((r) => Math.hypot(r.floor.pos.x - x, r.floor.pos.z - z) > r.radius + 0.3);
    const [x, z] = findSpot(0.4, HALF_D - 0.55, clear, 4, 0.1) ?? nearestOpen(grid, 0, HALF_D - 0.55, 6) ?? [0, HALF_D - 0.5];
    const rig = new HeroRig(kind);
    rig.obj.position.set(x, 0, z);
    this.scene.add(rig.obj);
    this.hero = { rig, x, z, yaw: 0, path: [], goal: null, stand: null, repathIn: 0, visit: null, cheer: 0 };
  }

  /** Stepping on things on the floor costs extra, so the hero walks round the mess where it can. */
  private messCost = (x: number, z: number) => {
    for (const r of this.items.values())
      if (r.state === 'floor' && Math.hypot(r.floor.pos.x - x, r.floor.pos.z - z) < r.radius + 0.12) return 4;
    return 0;
  };

  private updateHero(dt: number) {
    const h = this.hero;
    if (!h) return;
    const grid = this.walkGrid();
    const o = this.order;
    const target = o ? this.items.get(o.id) : undefined;
    const held = target?.state === 'held' ? target : undefined;

    // Heading for: the thing they were sent to fetch, its ring once told to put it back, else a
    // ring just filled (for a cheer). Talking to someone (play paused) keeps them where they are.
    let goal: [number, number] | null = null;
    let near = 0.3;
    if (o && target && this.enabled && o.phase !== 'carry') {
      if (o.phase === 'fetch') {
        goal = [target.floor.pos.x, target.floor.pos.z];
        near = 0.22 + target.radius;
      } else {
        goal = [target.def.slot[0], target.def.slot[2]];
        near = 0.5;
      }
      h.visit = null;
    } else if (h.visit && !o) {
      goal = h.visit;
      near = 0.45;
    }

    h.repathIn -= dt;
    if (!goal) {
      h.goal = h.stand = null;
      h.path = [];
    } else if (!h.goal || Math.hypot(goal[0] - h.goal[0], goal[1] - h.goal[1]) > 0.2 || h.repathIn <= 0) {
      h.goal = goal;
      h.repathIn = 0.25;
      h.stand = nearestOpen(grid, goal[0], goal[1], 4);
      const there = Math.hypot(goal[0] - h.x, goal[1] - h.z) <= near;
      h.path = !h.stand || there ? [] : findPath(grid, h.x, h.z, h.stand[0], h.stand[1], this.messCost) ?? [];
    }

    // Walk the path: a brisk trot, breaking into a dash over longer stretches so the hero keeps
    // up with a quick player instead of trailing behind.
    let speed = 0;
    if (h.path.length) {
      const [tx, tz] = h.path[0];
      const dx = tx - h.x;
      const dz = tz - h.z;
      const d = Math.hypot(dx, dz);
      const left = d + h.path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - h.path[i][0], p[1] - h.path[i][1]), 0);
      speed = Math.min(7.5, 3.6 + left * 1.8);
      const step = speed * dt;
      if (d <= step) {
        h.x = tx;
        h.z = tz;
        h.path.shift();
      } else {
        h.x += (dx / d) * step;
        h.z += (dz / d) * step;
      }
      h.yaw = turnToward(h.yaw, Math.atan2(dx, dz), dt * 16);
      if (h.goal && Math.hypot(h.goal[0] - h.x, h.goal[1] - h.z) <= near) h.path = [];
    } else if (h.goal) {
      h.yaw = turnToward(h.yaw, Math.atan2(h.goal[0] - h.x, h.goal[1] - h.z), dt * 8);
      if (o && target && goal) this.arrive(o, target);
      // Arrived at a ring: a hop of joy, then on with the day.
      else if (h.visit) {
        h.visit = null;
        h.cheer = 1;
      }
    } else if (!held) {
      // Nothing to do: turn to face the player.
      h.yaw = turnToward(h.yaw, this.view === 'side' ? SIDE_CAMERA[this.roomId] * (Math.PI / 2) : 0, dt * 3);
    }
    h.cheer = Math.max(0, h.cheer - dt * 1.6);

    h.rig.obj.position.set(h.x, 0, h.z);
    h.rig.obj.rotation.y = h.yaw;
    // Held up over their head, in both hands.
    // (Unless they just put it on its ring this frame.)
    if (held?.state === 'held') held.tPos.set(h.x, HERO_HANDS + held.hang + Math.abs(Math.sin(this.time * 9)) * 0.03 * Math.min(1, speed), h.z);
    h.rig.animate(this.time, dt, { speed, carrying: held?.state === 'held', cheer: h.cheer > 0 ? 1 - h.cheer : 0 });
  }

  /** The hero has got where they were going: pick the thing up, or put it on its ring. */
  private arrive(o: NonNullable<RoomScene['order']>, rt: ItemRt) {
    const h = this.hero!;
    h.goal = h.stand = null;
    if (o.phase === 'fetch') {
      rt.state = 'held';
      rt.snapped = false;
      rt.tRx = rt.tRz = 0;
      rt.tYaw = rt.def.rotY ?? 0;
      rt.tScale = 1;
      o.phase = 'carry';
    } else if (o.phase === 'deliver') {
      this.order = null;
      this.place(rt.def.id);
      h.visit = null;
      h.cheer = 1;
    }
  }

  /* ---------- frame ---------- */

  private applyLight() {
    const d = this.dark;
    this.hemi.intensity = lerp(1.5, 0.1, d);
    this.ambient.intensity = lerp(0.35, 0.05, d);
    this.key.intensity = lerp(2.3, 0.0, d);
    this.fill.intensity = lerp(0.6, 0.0, d);
    this.moon.intensity = lerp(0, 0.45, d);
    for (const g of this.build.glow) g.emissiveIntensity = lerp(0.04, 1.9, d);
    for (const l of this.build.lamps) l.emissiveIntensity = lerp(0.12, 1.5, d);
    for (const l of this.build.lampLights) l.intensity = lerp(0, 2.2, d);
    for (const s of this.build.sky) {
      s.emissiveIntensity = lerp(0.35, 0.12, d);
      s.color.set('#bfe6ff').lerp(new THREE.Color('#2c3a70'), d);
      s.emissive.set('#bfe6ff').lerp(new THREE.Color('#33407a'), d);
    }
    for (const r of this.rings.values()) (r.userData.ringMat as THREE.MeshStandardMaterial).emissiveIntensity = lerp(0.45, 1.2, d);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.updateHero(dt);

    const want = this.lightsOn ? 0 : 1;
    if (this.dark !== want) {
      this.dark = want > this.dark ? Math.min(1, this.dark + dt * 3.5) : Math.max(0, this.dark - dt * 3.5);
      this.applyLight();
    }
    for (const act of this.build.actors) act(this.time);
    for (const b of this.build.bulbs) {
      const tw = 0.5 + 0.5 * Math.sin(this.time * 2.2 + b.phase);
      b.m.emissiveIntensity = lerp(0.7, 2.4, this.dark) * (0.65 + 0.35 * tw);
    }

    const k = 1 - Math.exp(-dt * 14);
    for (const rt of this.items.values()) {
      const o = rt.outer;
      const was = o.position.clone();
      o.position.lerp(rt.tPos, k);
      this.keepAbove(rt, was);
      this.updateContact(rt);
      const dy = ((((rt.tYaw - o.rotation.y + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      o.rotation.y += dy * k;
      rt.inner.rotation.x += (rt.tRx - rt.inner.rotation.x) * k;
      rt.inner.rotation.z += (rt.tRz - rt.inner.rotation.z) * k;
      const s = o.scale.x + (rt.tScale - o.scale.x) * k;
      o.scale.setScalar(s);
      if (rt.state === 'held' && !this.hero && this.press?.id !== rt.def.id) {
        o.position.y = rt.tPos.y + Math.sin(this.time * 5) * 0.04;
      }
    }

    for (const d of this.decor.values()) {
      const o = d.outer.position;
      o.lerp(d.tPos, k);
      // Settling onto its spot it comes down over furniture, not through the side of it.
      if (!d.held) o.y = Math.max(o.y, Math.min(d.tPos.y, heightUnder(this.base, o.x, o.z, d.radius * 0.9)));
      const dy = ((((d.piece.yaw - d.outer.rotation.y + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      d.outer.rotation.y += dy * k;
      const want = d.held ? 1.08 : 1;
      d.outer.scale.setScalar(d.outer.scale.x + (want - d.outer.scale.x) * k);
      const surface = d.held ? heightUnder(this.base, o.x, o.z, 0.04) : d.tPos.y;
      this.shadowUnder(d.contact, d.outer, 0, d.size, d.center, surface);
    }

    const focus = this.hero ? (this.order?.id ?? null) : this.press?.moved ? this.press.id : this.selected;
    for (const [id, ring] of this.rings) {
      // With a hero, only the ring for the thing in their hands shows: they've found out where it goes.
      if (this.hero) ring.visible = this.order?.id === id && this.order.phase !== 'fetch' && this.items.get(id)!.state === 'held';
      const pulse = id === focus ? 1.15 + Math.sin(this.time * 8) * 0.12 : 1 + Math.sin(this.time * 2.5 + id.length) * 0.04;
      ring.scale.setScalar(pulse);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vel.y -= 5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, s.life / 0.7);
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      }
    }

    this.updateTag(focus);
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  /**
   * A thing on its way somewhere (under the finger, back to the floor, onto its ring) never
   * sinks into furniture: if its next step would, it lifts over first.
   */
  private keepAbove(rt: ItemRt, was: THREE.Vector3) {
    const o = rt.outer.position;
    const travel = Math.hypot(rt.tPos.x - o.x, rt.tPos.z - o.z);
    if (travel < 0.03) return;
    let clear = this.carryHeight(rt, o.x, o.z) - CARRY_GAP * 0.5;
    // Heading for its own ring: it may go no higher than the ring needs, so it can still slide
    // in under a shelf above it, but it comes over the edge of the chest, not through the side.
    if (rt.state === 'placed' || rt.snapped) clear = Math.min(clear, rt.def.slot[1]);
    if (o.y < clear) {
      // Rise in place rather than cutting through the side.
      if (was.y < clear - 0.02) o.set(was.x, Math.min(clear, was.y + 0.25), was.z);
      else o.y = clear;
    }
  }

  /** Puts the contact shadow on the surface under the item: dark and tight when resting, faint and wide when lifted. */
  private updateContact(rt: ItemRt) {
    const c = rt.contact;
    const o = rt.outer.position;
    const wall = rt.def.orient === 'wall' && rt.state === 'placed';
    c.visible = !wall;
    if (wall) return;
    const onSlot = rt.state === 'placed' || rt.snapped;
    const base = onSlot ? rt.def.slot[1] : heightUnder(this.heights, o.x, o.z, 0.04);
    this.shadowUnder(c, rt.outer, rt.inner.rotation.x, rt.size, rt.center, base);
  }

  /** Soft oval the size of a thing's footprint on the surface under it; fainter and wider as it lifts. */
  private shadowUnder(c: THREE.Mesh, outer: THREE.Object3D, tiltX: number, size: THREE.Vector3, center: THREE.Vector3, base: number) {
    const o = outer.position;
    const lift = Math.max(0, o.y - base);
    const t = Math.min(1, lift / 1.1);
    // Shaped like the item's own footprint (a long car gets a long shadow), turned with it,
    // and sitting under the middle of the item rather than under its pivot.
    const flat = Math.abs(tiltX) > 0.7;
    const s = outer.scale.x;
    const fw = size.x * s;
    const fd = (flat ? size.y : size.z) * s;
    const ox = center.x * s;
    const oz = (flat ? -center.y : center.z) * s;
    const yaw = outer.rotation.y;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const grow = 1.3 + t * 0.5;
    c.position.set(o.x + ox * cos + oz * sin, base + 0.006, o.z - ox * sin + oz * cos);
    c.rotation.set(-Math.PI / 2, 0, yaw);
    c.scale.set(fw * grow + 0.04, fd * grow + 0.04, 1);
    (c.material as THREE.MeshBasicMaterial).opacity = (1 - t * 0.8) * (1 - this.dark * 0.6);
  }

  private updateTag(focus: string | null) {
    if (this.dpress?.moved) {
      const d = this.decor.get(this.dpress.id);
      if (d) {
        const p = this.project(d.outer.position.clone().add(new THREE.Vector3(0, d.size.y + 0.25, 0)));
        this.tag.textContent = this.dpress.outside ? 'Put away' : decorName(d.piece.kind);
        this.tag.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
        this.tag.classList.add('show');
        return;
      }
    }
    const rt = focus ? this.items.get(focus) : undefined;
    if (!rt || rt.state === 'placed') {
      this.tag.classList.remove('show');
      return;
    }
    const p = this.project(rt.outer.position.clone().add(new THREE.Vector3(0, 0.75, 0)));
    this.tag.textContent = rt.def.name;
    this.tag.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`;
    this.tag.classList.add('show');
  }

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  /* ---------- decorations ---------- */

  /** Pieces as they stand now, in the order they were added. */
  decorPieces(): DecorPiece[] {
    return [...this.decor.values()].map((d) => ({ ...d.piece }));
  }

  /** Brings the room in line with `pieces` (e.g. after Clear); no-op when nothing differs. */
  setDecor(pieces: DecorPiece[]) {
    if (this.roomId !== 'bedroom' || sameDecor(pieces, this.decorPieces())) return;
    const keep = new Set(pieces.map((p) => p.id));
    for (const id of [...this.decor.keys()]) if (!keep.has(id)) this.removeDecor(id);
    for (const p of pieces) {
      const d = this.decor.get(p.id);
      if (!d) this.addDecor(p, true);
      else {
        d.piece = { ...p };
        d.tPos.set(p.x, this.restHeight(p.x, p.z, d.radius), p.z);
      }
    }
    this.resettleDecor();
    this.measureWithDecor();
  }

  /**
   * Starts dragging a new decoration straight from the tray: the pointer that pressed the tray
   * tile now carries the piece into the room. Returns false when the room is full.
   */
  grabNewDecor(kind: DecorKind, e: PointerEvent): boolean {
    if (!this.decorEdit || this.decor.size >= MAX_DECOR) return false;
    const id = `${kind}-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
    const d = this.addDecor({ id, kind, x: 0, z: HALF_D - 0.6, yaw: 0 }, false);
    d.outer.position.set(0, 1.2, HALF_D - 0.4);
    this.renderer.domElement.setPointerCapture(e.pointerId);
    const { x, y } = this.local(e);
    this.dpress = { id, isNew: true, from: null, moved: true, x, y, outside: true };
    d.held = true;
    this.carryDecor(d, x, y);
    return true;
  }

  private addDecor(p: DecorPiece, settle: boolean): DecorRt {
    const inner = makeDecor(p.kind);
    const outer = new THREE.Group();
    outer.add(inner);
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const pick = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
    pick.scale.setScalar(Math.max(0.3, Math.max(size.x, size.y, size.z) * 0.6));
    pick.position.copy(center);
    pick.userData.decorId = p.id;
    outer.add(pick);
    const contact = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, toneMapped: false }),
    );
    contact.renderOrder = 1;
    this.decorRoot.add(outer, contact);
    // Round footprint: half the diagonal, so it clears neighbours whichever way it is turned.
    const radius = Math.max(0.12, Math.hypot(size.x, size.z) / 2);
    const d: DecorRt = { piece: { ...p }, outer, pick, contact, radius, size, center, tPos: new THREE.Vector3(), held: false };
    this.decor.set(p.id, d);
    const y = this.restHeight(p.x, p.z, radius);
    d.tPos.set(p.x, y, p.z);
    if (settle) {
      outer.position.copy(d.tPos);
      outer.rotation.y = p.yaw;
    }
    return d;
  }

  /**
   * Decorations saved before the room gained new furniture (the crib) may stand where it is now:
   * each one that no longer fits moves to the nearest spot that does, or is put away if none.
   */
  private resettleDecor() {
    let moved = false;
    for (const d of [...this.decor.values()]) {
      if (d.held || this.decorFits(d, d.piece.x, d.piece.z)) continue;
      moved = true;
      const spot = findSpot(d.piece.x, d.piece.z, (x, z) => this.decorFits(d, x, z), 3, 0.1);
      if (!spot) {
        this.removeDecor(d.piece.id);
        continue;
      }
      [d.piece.x, d.piece.z] = spot;
      d.tPos.set(spot[0], this.restHeight(spot[0], spot[1], d.radius), spot[1]);
      d.outer.position.copy(d.tPos);
    }
    // Dress the bedroom saves the new places, so the pieces stay where they now stand.
    if (moved && this.decorEdit) queueMicrotask(() => !this.disposed && this.onDecorChange?.(this.decorPieces()));
  }

  private removeDecor(id: string) {
    const d = this.decor.get(id);
    if (!d) return;
    this.decorRoot.remove(d.outer, d.contact);
    disposeTree(d.outer);
    disposeTree(d.contact);
    this.decor.delete(id);
  }

  private restHeight(x: number, z: number, r: number) {
    return heightUnder(this.base, x, z, r * 0.7);
  }

  /** A decoration may stand here: inside the room, level all the way under it, clear of others and of tidy-up spots. */
  private decorFits(d: DecorRt, x: number, z: number) {
    return this.decorProblem(d, x, z) === null;
  }

  /** Why a decoration can't stand at (x, z), in the player's words; null if it can. */
  private decorProblem(d: DecorRt, x: number, z: number): string | null {
    const r = d.radius;
    if (Math.abs(x) > HALF_W - r - 0.05 || Math.abs(z) > HALF_D - r - 0.05) return 'Too close to the wall';
    for (const s of BEDROOM_SLOTS) if (Math.hypot(s.x - x, s.z - z) < r + SLOT_CLEARANCE) return `That spot is for the ${s.name}`;
    const [lo, hi] = heightRange(this.base, x, z, r * 0.8);
    if (hi - lo > 0.03 || hi > 1.9) return 'It needs a flat spot to stand on';
    for (const o of this.decor.values()) {
      if (o === d) continue;
      if (Math.hypot(o.piece.x - x, o.piece.z - z) < o.radius + r + 0.02) return 'Something is already there';
    }
    return null;
  }

  private hitDecor(x: number, y: number): string | null {
    const picks = [...this.decor.values()].map((d) => d.pick);
    const hits = this.rayFrom(x, y).intersectObjects(picks, false);
    return hits.length ? (hits[0].object.userData.decorId as string) : null;
  }

  /** The top surface the pointer is over (bed, chest, floor...): what the player sees under the finger. */
  private surfaceAt(x: number, y: number): [number, number] | null {
    const rc = this.rayFrom(x, y);
    const n = new THREE.Vector3();
    for (const h of rc.intersectObjects(this.solids, false)) {
      if (!h.face) continue;
      n.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      if (n.y > 0.5) return [h.point.x, h.point.z];
    }
    const p = new THREE.Vector3();
    return rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p) ? [p.x, p.z] : null;
  }

  /** Carries a decoration over the surface under the pointer, high enough to clear the furniture beneath it. */
  private carryDecor(d: DecorRt, x: number, y: number) {
    const at = this.surfaceAt(x, y);
    if (!at) return;
    const hx = THREE.MathUtils.clamp(at[0], -HALF_W + d.radius, HALF_W - d.radius);
    const hz = THREE.MathUtils.clamp(at[1], -HALF_D + d.radius, HALF_D - d.radius);
    d.tPos.set(hx, heightUnder(this.base, hx, hz, d.radius) + CARRY_GAP, hz);
    this.dropAt = [at[0], at[1]];
  }

  private decorDown(e: PointerEvent) {
    const { x, y } = this.local(e);
    const id = this.hitDecor(x, y);
    if (!id) return;
    this.renderer.domElement.setPointerCapture(e.pointerId);
    this.dpress = { id, isNew: false, from: { ...this.decor.get(id)!.piece }, moved: false, x, y, outside: false };
  }

  private decorMove(e: PointerEvent) {
    const { x, y } = this.local(e);
    const p = this.dpress;
    if (!p) {
      this.renderer.domElement.style.cursor = this.hitDecor(x, y) ? 'grab' : 'default';
      return;
    }
    const d = this.decor.get(p.id);
    if (!d) return;
    if (!p.moved && Math.hypot(x - p.x, y - p.y) > DRAG_START_PX) p.moved = true;
    if (!p.moved) return;
    d.held = true;
    // Below or beside the room (over the tray): letting go there puts it away.
    p.outside = x < 0 || y < 0 || x > this.width || y > this.height;
    this.carryDecor(d, x, y);
    this.renderer.domElement.style.cursor = 'grabbing';
  }

  private decorUp(e: PointerEvent) {
    const p = this.dpress;
    this.dpress = null;
    this.renderer.domElement.style.cursor = 'default';
    if (!p) return;
    const d = this.decor.get(p.id);
    if (!d) return;
    if (!p.moved) {
      // A tap turns it an eighth of a turn.
      d.piece.yaw = (d.piece.yaw + Math.PI / 4) % TAU;
      this.onDecorChange?.(this.decorPieces());
      return;
    }
    const { x, y } = this.local(e);
    const outside = x < 0 || y < 0 || x > this.width || y > this.height;
    this.dropDecor(p, outside ? 'away' : this.dropAt ?? [d.tPos.x, d.tPos.z]);
  }

  /** Lets go of a carried decoration: at the nearest spot it fits, back where it was, or into the tray. */
  private dropDecor(p: { id: string; isNew: boolean; from: DecorPiece | null }, at: [number, number] | 'away' | null) {
    const d = this.decor.get(p.id);
    if (!d) return;
    d.held = false;
    let spot: [number, number] | null = null;
    if (at && at !== 'away') {
      // Stay on the surface it was dropped on (the bed, the floor...), nudged to the nearest free bit;
      // only a small nudge may change surface, so nothing ends up hidden somewhere unexpected.
      const level = heightUnder(this.base, at[0], at[1], 0.05);
      const same = (x: number, z: number) => Math.abs(this.restHeight(x, z, d.radius) - level) < 0.04 && this.decorFits(d, x, z);
      spot = findSpot(at[0], at[1], same, 0.7, 0.05) ?? findSpot(at[0], at[1], (x, z) => this.decorFits(d, x, z), 0.25, 0.05);
      if (!spot) this.onDecorNote?.(this.decorProblem(d, at[0], at[1]) ?? 'No room there');
    }
    if (spot) {
      d.piece.x = spot[0];
      d.piece.z = spot[1];
    } else if (at !== 'away' && p.from) {
      d.piece = { ...p.from };
    } else {
      this.removeDecor(p.id);
      this.onDecorChange?.(this.decorPieces());
      return;
    }
    d.tPos.set(d.piece.x, this.restHeight(d.piece.x, d.piece.z, d.radius), d.piece.z);
    this.onDecorChange?.(this.decorPieces());
  }
}
