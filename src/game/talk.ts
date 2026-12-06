import { LEVEL_ITEMS, ROOM_SECONDS, describeLimit } from './rooms';
import { REWARD_AT } from './progress';

/** Someone in the house who has a tip for the player when tapped. */
export interface Speaker {
  id: SpeakerId;
  name: string;
  /** Each talk is one chat of a page or two; talking again moves on to the next chat. */
  chats: string[][];
}

export type SpeakerId = 'mum' | 'mochi' | 'grandpa' | 'tofu' | 'grandma' | 'pochi';

const three = Math.round(ROOM_SECONDS / 3);
const two = Math.round((ROOM_SECONDS * 2) / 3);

export const SPEAKERS: Record<SpeakerId, Speaker> = {
  mum: {
    id: 'mum',
    name: 'Mum',
    chats: [
      ['Oh, hello sweetie! Dinner is nearly ready.', 'Every thing has a red ring where it lives. Drag it onto its ring to put it back!'],
      ['Not a fan of dragging? Tap a thing to pick it up...', '...then tap its red ring to put it down. Easy as rice!'],
      ['Dropped something in the wrong place? Don’t worry.', 'It just goes back to where it was on the floor. Try again!'],
    ],
  },
  mochi: {
    id: 'mochi',
    name: 'Mochi',
    chats: [
      ['Mew! Mew mew!', '(Mochi looks at the empty mat. The pet bowl goes there!)'],
      ['Mrrrow...', '(Mochi is waiting. The names under the room show what’s still to tidy.)'],
    ],
  },
  grandpa: {
    id: 'grandpa',
    name: 'Grandpa',
    chats: [
      ['Hm? The newspaper says you’re the fastest tidier in town!', `Tidy a room within ${three} seconds for 3 stars. Within ${two} seconds gets 2.`],
      [`Every room gives you ${describeLimit()} to put everything back.`, 'But the clock stops while we chat, so take your time reading!'],
      [
        `Level 1 has ${LEVEL_ITEMS[1]} things in each room. Level 2 has ${LEVEL_ITEMS[2]}, and Level 3 has ${LEVEL_ITEMS[3]}!`,
        'Tidy the whole house to open the next level.',
      ],
    ],
  },
  tofu: {
    id: 'tofu',
    name: 'Tofu',
    chats: [
      ['Zzz... zzz...', '(Tofu is fast asleep. Try the Lights off button. It’s cosy at night!)'],
      ['Purrr... zzz...', '(Tofu dreams of a tidy house. Shh, don’t wake the cat!)'],
    ],
  },
  grandma: {
    id: 'grandma',
    name: 'Grandma',
    chats: [
      ['A tidy genkan brings good luck, dear!', `Put back ${REWARD_AT} things and you can play Sweep for Tatsu from your rewards.`],
      ['Tidy the whole house and even more rewards open up.', 'You can dress the bedroom, or play Koro’s Tidy Run!'],
      ['Coats and caps go up on the coat stand.', 'Things that hang, like the dog leash, have their rings up on the wall.'],
    ],
  },
  pochi: {
    id: 'pochi',
    name: 'Pochi',
    chats: [
      ['Woof! Woof woof!', '(Pochi’s tail wags. The dog leash goes on its hook by the door!)'],
      ['Arf!', '(Pochi wants a walk... once the entry is tidy!)'],
    ],
  },
};

export const isSpeaker = (id: unknown): id is SpeakerId => typeof id === 'string' && Object.hasOwn(SPEAKERS, id);

const said = new Map<SpeakerId, number>();

/** The next chat from this speaker: each talk gives the next tip, round and round. */
export function nextChat(id: SpeakerId): { name: string; pages: string[] } {
  const s = SPEAKERS[id];
  const n = said.get(id) ?? 0;
  said.set(id, n + 1);
  return { name: s.name, pages: s.chats[n % s.chats.length] };
}

/** Test helper: everyone starts from their first tip again. */
export function resetChats() {
  said.clear();
}
