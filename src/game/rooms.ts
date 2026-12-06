export type RoomId = 'bedroom' | 'living' | 'kitchen' | 'entry';
export type Vec3 = [number, number, number];

export type ItemKind =
  | 'pillow' | 'plush' | 'folded' | 'clock' | 'book' | 'papers' | 'globe' | 'car' | 'ball'
  | 'brush' | 'musicbox' | 'frame' | 'slippers' | 'shoes' | 'boots' | 'bag' | 'teapot' | 'cup'
  | 'remote' | 'vase' | 'gamebox' | 'radio' | 'plant' | 'basket' | 'zabuton' | 'kettle'
  | 'board' | 'ricecooker' | 'rack' | 'bowl' | 'plates' | 'jar' | 'lunchbox' | 'cereal'
  | 'pot' | 'pan' | 'petbowl' | 'coat' | 'scarf' | 'cap' | 'keys' | 'umbrella' | 'leash' | 'towel';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  color: string;
  accent?: string;
  /** Where the item belongs. y is the surface it rests on (or the hook it hangs from). */
  slot: Vec3;
  /** 'flat' rings lie on a surface; 'wall' rings face the room (hooks, fridge door). */
  orient?: 'flat' | 'wall';
  /** Yaw when placed. */
  rotY?: number;
}

export interface RoomDef {
  id: RoomId;
  name: string;
  /** Floor area kept free of furniture where items start out: [x0, z0, x1, z1]. */
  messZone: [number, number, number, number];
  items: ItemDef[];
}

export const ROOM_W = 8;
export const ROOM_D = 6;
export const ROOM_H = 3;
export const HALF_W = ROOM_W / 2;
export const HALF_D = ROOM_D / 2;

const it = (
  id: string,
  name: string,
  kind: ItemKind,
  color: string,
  slot: Vec3,
  extra: Partial<ItemDef> = {},
): ItemDef => ({ id, name, kind, color, slot, ...extra });

export const ROOMS: Record<RoomId, RoomDef> = {
  bedroom: {
    id: 'bedroom',
    name: 'Bedroom',
    messZone: [-2.5, 0.1, 2.3, 2.6],
    items: [
      it('pillow', 'Pillow', 'pillow', '#fbf4ea', [-3.05, 0.66, -2.45], { accent: '#f2b8c6' }),
      it('bear', 'Teddy bear', 'plush', '#c98b5a', [-1.6, 0.66, -2.45], { accent: '#f4d7b5' }),
      it('quilt', 'Quilt', 'folded', '#8fc1e3', [-2.3, 0.66, -1.35], { accent: '#ffffff' }),
      it('pajamas', 'Pajamas', 'folded', '#f6c2d4', [-1.45, 0.66, -1.4], { accent: '#ffe9f1' }),
      it('clock', 'Alarm clock', 'clock', '#f28c6b', [-0.62, 0.62, -2.6]),
      it('storybook', 'Storybook', 'book', '#e8574c', [3.62, 1.66, -1.05], { rotY: Math.PI / 2 }),
      it('comic', 'Comic', 'book', '#4f8ee0', [3.62, 1.66, -0.35], { rotY: Math.PI / 2 }),
      it('globe', 'Snow globe', 'globe', '#bfe6f5', [3.62, 1.66, 0.35]),
      it('car', 'Toy car', 'car', '#e94f45', [3.3, 0.72, 0.3]),
      it('drawings', 'Drawings', 'papers', '#fffdf7', [3.3, 0.72, 0.85], { accent: '#7cc576' }),
      it('ball', 'Ball', 'ball', '#ffcf4a', [3.3, 0.72, 1.4], { accent: '#ef6a5b' }),
      it('brush', 'Hairbrush', 'brush', '#b789e0', [1.55, 1.22, -2.62]),
      it('musicbox', 'Music box', 'musicbox', '#f5a3b8', [2.2, 1.22, -2.62], { accent: '#ffd76a' }),
      it('frame', 'Photo frame', 'frame', '#d9a35f', [2.85, 1.22, -2.66]),
      it('slippers', 'Slippers', 'slippers', '#ffb3c7', [-0.55, 0.0, -0.75]),
      it('schoolbag', 'School bag', 'bag', '#e45a4f', [0.85, 0.0, -2.55], { accent: '#ffd76a' }),
    ],
  },
  living: {
    id: 'living',
    name: 'Living room',
    messZone: [-2.4, 0.2, 2.5, 2.6],
    items: [
      it('cushion1', 'Yellow cushion', 'pillow', '#ffd166', [-2.85, 0.52, -2.35]),
      it('cushion2', 'Blue cushion', 'pillow', '#7fb8e6', [-1.15, 0.52, -2.35]),
      it('throw', 'Throw blanket', 'folded', '#e98a7a', [-2.0, 0.52, -2.2], { accent: '#fff1e6' }),
      it('teapot', 'Teapot', 'teapot', '#5c9e8f', [-0.95, 0.4, -1.1]),
      it('teacup', 'Teacup', 'cup', '#fff7ec', [-0.3, 0.4, -0.95], { accent: '#5c9e8f' }),
      it('remote', 'Remote', 'remote', '#3d3f4a', [0.35, 0.4, -1.15]),
      it('novel', 'Novel', 'book', '#3f7fc4', [3.55, 0.47, -1.7], { rotY: Math.PI / 2 }),
      it('album', 'Photo album', 'book', '#c45a7f', [3.55, 0.47, -0.75], { rotY: Math.PI / 2 }),
      it('vase', 'Vase', 'vase', '#4aa3c7', [3.55, 0.97, -1.7], { accent: '#ff9db0' }),
      it('game', 'Board game', 'gamebox', '#ff8a5c', [3.55, 0.97, -0.75], { accent: '#ffe08a' }),
      it('newspaper', 'Newspaper', 'papers', '#f4f1ea', [3.55, 1.47, -1.7], { accent: '#9aa0a6' }),
      it('radio', 'Radio', 'radio', '#e3b04b', [3.55, 1.47, -0.75], { accent: '#6b4b2a' }),
      it('plant', 'Little plant', 'plant', '#6cbf6a', [-3.6, 0.72, 0.3], { accent: '#e8a06a' }),
      it('yarn', 'Yarn basket', 'basket', '#d6a66b', [-3.6, 0.72, 1.0], { accent: '#ff7f96' }),
      it('zabuton', 'Floor cushion', 'zabuton', '#9a6fc4', [0.95, 0.0, -0.95]),
      it('basket', 'Toy basket', 'basket', '#c98f52', [-3.55, 0.0, -1.35], { accent: '#7fd0a0' }),
    ],
  },
  kitchen: {
    id: 'kitchen',
    name: 'Kitchen',
    messZone: [-1.5, -0.6, 2.6, 2.6],
    items: [
      it('kettle', 'Kettle', 'kettle', '#e2553f', [-3.25, 0.95, -2.5]),
      it('board', 'Cutting board', 'board', '#e3b27a', [-2.45, 0.95, -2.5]),
      it('ricecooker', 'Rice cooker', 'ricecooker', '#fdfbf7', [-1.6, 0.95, -2.5], { accent: '#7fc8a9' }),
      it('rack', 'Dish rack', 'rack', '#bcd3e0', [0.55, 0.95, -2.5]),
      it('towel', 'Dish towel', 'towel', '#ffcf5c', [1.3, 0.95, -2.5], { accent: '#e96b5a' }),
      it('bowls', 'Bowls', 'bowl', '#f3e6d0', [-3.0, 1.62, -2.75], { accent: '#4f7cc4' }),
      it('plates', 'Plates', 'plates', '#ffffff', [-2.2, 1.62, -2.75], { accent: '#4f7cc4' }),
      it('mugs', 'Mug', 'cup', '#f28c6b', [-1.4, 1.62, -2.75], { accent: '#ffffff' }),
      it('jar', 'Honey jar', 'jar', '#ffbf3f', [-0.6, 1.62, -2.75], { accent: '#fff3d1' }),
      it('fruit', 'Fruit bowl', 'bowl', '#ffffff', [-2.95, 0.78, 0.0], { accent: '#ff6b5b' }),
      it('lunchbox', 'Lunch box', 'lunchbox', '#e85d75', [-2.25, 0.78, 0.55], { accent: '#ffd76a' }),
      it('cereal', 'Cereal box', 'cereal', '#ffb43f', [3.2, 2.0, -2.4], { accent: '#e2553f' }),
      it('list', 'Shopping list', 'papers', '#ffe98a', [3.2, 1.45, -1.86], { orient: 'wall', accent: '#4f8ee0' }),
      it('pot', 'Soup pot', 'pot', '#8a98a8', [3.6, 1.0, 0.3]),
      it('pan', 'Frying pan', 'pan', '#3e4450', [3.6, 1.0, 0.95], { rotY: Math.PI / 2 }),
      it('petbowl', 'Pet bowl', 'petbowl', '#5cb0e6', [1.55, 0.0, -1.55]),
    ],
  },
  entry: {
    id: 'entry',
    name: 'Entry',
    messZone: [-2.5, -0.6, 2.5, 2.6],
    items: [
      it('sneakers', 'Sneakers', 'shoes', '#ffffff', [-3.55, 0.38, -2.0], { accent: '#4f8ee0', rotY: Math.PI / 2 }),
      it('loafers', 'Loafers', 'shoes', '#7a4a2a', [-3.55, 0.38, -1.0], { accent: '#5a361d', rotY: Math.PI / 2 }),
      it('rainboots', 'Rain boots', 'boots', '#ffcf3f', [-3.55, 0.88, -2.0], { rotY: Math.PI / 2 }),
      it('boots', 'Winter boots', 'boots', '#8a5a3c', [-3.55, 0.88, -1.0], { rotY: Math.PI / 2 }),
      it('sandals', 'Sandals', 'slippers', '#e9a15a', [-3.55, 1.38, -2.0], { rotY: Math.PI / 2 }),
      it('houseslippers', 'House slippers', 'slippers', '#8fc9e6', [-3.55, 1.38, -1.0], { rotY: Math.PI / 2 }),
      it('coat', 'Coat', 'coat', '#d9534f', [3.0, 1.72, 1.0], { orient: 'wall' }),
      it('scarf', 'Scarf', 'scarf', '#5cb85c', [3.6, 1.72, 1.0], { orient: 'wall', accent: '#ffffff' }),
      it('cap', 'Cap', 'cap', '#4f7cc4', [3.3, 2.1, 1.0], { orient: 'wall' }),
      it('keys', 'Keys', 'keys', '#f2c14e', [2.1, 0.9, -2.6]),
      it('mail', 'Mail', 'papers', '#fff8ea', [2.65, 0.9, -2.6], { accent: '#e2553f' }),
      it('flowers', 'Flower vase', 'vase', '#7fc8e6', [3.2, 0.9, -2.6], { accent: '#ffffff' }),
      it('umbrella', 'Umbrella', 'umbrella', '#e25b8a', [1.15, 0.0, -2.6]),
      it('tote', 'Tote bag', 'bag', '#e8c99a', [-3.4, 0.46, 1.0], { accent: '#c0563f' }),
      it('backpack', 'Backpack', 'bag', '#4fa36b', [-3.4, 0.46, 1.8], { accent: '#ffd76a' }),
      it('leash', 'Dog leash', 'leash', '#e2553f', [-1.0, 1.45, -2.93], { orient: 'wall' }),
    ],
  },
};

export const ROOM_ORDER: RoomId[] = ['bedroom', 'living', 'kitchen', 'entry'];
export const ITEMS_PER_ROOM = 16;
export const TOTAL_ITEMS = ROOM_ORDER.length * ITEMS_PER_ROOM;

/** Small deterministic PRNG so the mess looks the same every visit. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MessSpot {
  x: number;
  z: number;
  yaw: number;
  tilt: number;
}

/** Where each item lies on the floor before it is put away (same order as items). */
export function messLayout(room: RoomDef): MessSpot[] {
  const [x0, z0, x1, z1] = room.messZone;
  const cols = 4;
  const rows = 4;
  const cw = (x1 - x0) / cols;
  const ch = (z1 - z0) / rows;
  const rand = rng(room.id.length * 7919 + room.id.charCodeAt(0) * 31);
  const cells = Array.from({ length: cols * rows }, (_, i) => i);
  // Shuffle so neighbouring items aren't always in neighbouring cells.
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  return room.items.map((_, i) => {
    const c = cells[i % cells.length];
    const cx = x0 + (c % cols + 0.5) * cw;
    const cz = z0 + (Math.floor(c / cols) + 0.5) * ch;
    return {
      x: cx + (rand() - 0.5) * cw * 0.35,
      z: cz + (rand() - 0.5) * ch * 0.3,
      yaw: rand() * Math.PI * 2,
      tilt: rand() < 0.3 ? (rand() - 0.5) * 0.5 : 0,
    };
  });
}

export function findItem(roomId: RoomId, itemId: string): ItemDef | undefined {
  return ROOMS[roomId].items.find((i) => i.id === itemId);
}
