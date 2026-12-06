import * as THREE from 'three';
import { HALF_D, HALF_W, ROOMS, messLayout, type ItemDef, type RoomId } from '../game/rooms';
import { SIDE_CAMERA, buildRoom, type BedroomTheme, type RoomBuild, type RoomView } from './furniture';
import { makeItem } from './items';
import { canvasTexture, isShared } from './kit';
import { heightUnder, makeHeightField, type HeightField } from './heightField';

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
}

type ItemState = 'floor' | 'held' | 'placed';

interface ItemRt {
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

  constructor(private container: HTMLElement, opts: RoomSceneOpts) {
    this.lightsOn = opts.lightsOn;
    this.dark = opts.lightsOn ? 0 : 1;
    this.onPlace = opts.onPlace;
    this.enabled = opts.enabled ?? true;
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
    this.measureFurniture();
    this.addItems(opts.room, opts.items ?? ROOMS[opts.room].items, opts.placed);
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

      const m = mess[i];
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
    if (on) return;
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
      if ((o as THREE.Mesh).isMesh && !o.userData.wallSide) solids.push(o);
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
  }

  /** Height a thing must be carried at to clear whatever is under its footprint. */
  private carryHeight(rt: ItemRt, x: number, z: number) {
    return heightUnder(this.heights, x, z, rt.radius * 1.12) + CARRY_GAP;
  }

  /** Rebuilds the furniture for the other camera (a phone turned on its side) and turns wall rings to face it. */
  private setView(view: RoomView) {
    this.view = view;
    this.scene.remove(this.build.root);
    disposeTree(this.build.root);
    this.build = buildRoom(this.roomId, this.theme, view);
    this.scene.add(this.build.root);
    this.measureFurniture();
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

  private dropTolerance() {
    return Math.max(46, Math.min(this.width, this.height) * 0.075);
  }

  private nearSlot(id: string, x: number, y: number) {
    const s = this.screenOf(id, 'slot');
    return !!s && Math.hypot(s.x - x, s.y - y) <= this.dropTolerance();
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!this.enabled) return;
    const { x, y } = this.local(e);
    const id = this.hitItem(x, y);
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
    const { x, y } = this.local(e);
    if (!this.press) {
      this.renderer.domElement.style.cursor = this.enabled && this.hitItem(x, y) ? 'grab' : 'default';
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
    if (this.press?.id && this.press.moved) this.release(this.press.id);
    this.press = null;
  };

  private onLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !this.press) this.renderer.domElement.style.cursor = 'default';
  };

  private hold(id: string) {
    const rt = this.items.get(id);
    if (!rt || rt.state === 'placed') return;
    rt.state = 'held';
    rt.tPos.set(rt.floor.pos.x, rt.floor.pos.y + 0.4, rt.floor.pos.z);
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

    const want = this.lightsOn ? 0 : 1;
    if (this.dark !== want) {
      this.dark = want > this.dark ? Math.min(1, this.dark + dt * 3.5) : Math.max(0, this.dark - dt * 3.5);
      this.applyLight();
    }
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
      if (rt.state === 'held' && this.press?.id !== rt.def.id) {
        o.position.y = rt.tPos.y + Math.sin(this.time * 5) * 0.04;
      }
    }

    const focus = this.press?.moved ? this.press.id : this.selected;
    for (const [id, ring] of this.rings) {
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
    const lift = Math.max(0, o.y - base);
    const t = Math.min(1, lift / 1.1);
    // Shaped like the item's own footprint (a long car gets a long shadow), turned with it,
    // and sitting under the middle of the item rather than under its pivot.
    const flat = Math.abs(rt.inner.rotation.x) > 0.7;
    const s = rt.outer.scale.x;
    const fw = rt.size.x * s;
    const fd = (flat ? rt.size.y : rt.size.z) * s;
    const ox = rt.center.x * s;
    const oz = (flat ? -rt.center.y : rt.center.z) * s;
    const yaw = rt.outer.rotation.y;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const grow = 1.3 + t * 0.5;
    c.position.set(o.x + ox * cos + oz * sin, base + 0.006, o.z - ox * sin + oz * cos);
    c.rotation.set(-Math.PI / 2, 0, yaw);
    c.scale.set(fw * grow + 0.04, fd * grow + 0.04, 1);
    (c.material as THREE.MeshBasicMaterial).opacity = (1 - t * 0.8) * (1 - this.dark * 0.6);
  }

  private updateTag(focus: string | null) {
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
}
