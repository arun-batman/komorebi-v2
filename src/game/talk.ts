import { LEVEL_ITEMS, ROOM_SECONDS, describeLimit } from './rooms';
import { REWARD_AT } from './progress';

/** Someone in the house who has a tip for the player when tapped. */
export interface Speaker {
  id: SpeakerId;
  name: string;
  /** Each talk is one chat of a page or two; talking again moves on to the next chat. */
  chats: string[][];
  /** Said instead of `chats` to young players who tidy without a clock. */
  untimedChats?: string[][];
}

export type SpeakerId = 'mum' | 'dad' | 'mochi' | 'grandpa' | 'tofu' | 'grandma' | 'pochi' | 'baby';

const three = Math.round(ROOM_SECONDS / 3);
const two = Math.round((ROOM_SECONDS * 2) / 3);

export const SPEAKERS: Record<SpeakerId, Speaker> = {
  mum: {
    id: 'mum',
    name: 'Mum',
    chats: [
      ['Oh, hello sweetie! Dinner is nearly ready.', 'Tap a thing on the floor and you’ll run over and pick it up!'],
      ['Once it’s in your hands, a red ring lights up where it lives...', '...so tap the ring and you’ll carry it home. Easy as rice!'],
      ['Picked up the wrong thing? Don’t worry.', 'Just tap another one. You’ll put the first one down and go and get the new one.'],
    ],
  },
  dad: {
    id: 'dad',
    name: 'Dad',
    chats: [
      ['Chop, chop, chop! Dinner needs lots of veggies.', 'Tidying is like cooking: start with the things nearest to you and you’ll be done in no time!'],
      ['Don’t forget to look up!', 'The plates and the honey jar live on the shelf above the counter.'],
      ['Changed your mind on the way?', 'Tap a different thing and you’ll head for that one instead.'],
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
    untimedChats: [
      ['Hm? The newspaper says you’re the best tidier in town!', 'No need to hurry. There’s no clock for you, so take all the time you like.'],
      ['Every thing has a home with a red ring.', 'Pick one thing at a time and find where it lives. You’re doing great!'],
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
  baby: {
    id: 'baby',
    name: 'Baby Sora',
    chats: [
      ['Zzz... zzz...', '(Baby Sora is fast asleep. The music box goes on the dresser. Its tune helps the baby sleep!)'],
      ['*tiny yawn*... zzz...', '(Shh! The slippers go by the bed, ready for the morning.)'],
    ],
  },
};

export const isSpeaker = (id: unknown): id is SpeakerId => typeof id === 'string' && Object.hasOwn(SPEAKERS, id);

const said = new Map<SpeakerId, number>();

/** The next chat from this speaker: each talk gives the next tip, round and round. */
export function nextChat(id: SpeakerId, timed = true): { name: string; pages: string[] } {
  const s = SPEAKERS[id];
  const chats = (!timed && s.untimedChats) || s.chats;
  const n = said.get(id) ?? 0;
  said.set(id, n + 1);
  return { name: s.name, pages: chats[n % chats.length] };
}

/** Test helper: everyone starts from their first tip again. */
export function resetChats() {
  said.clear();
}
