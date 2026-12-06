import { beforeEach, describe, expect, it } from 'vitest';
import { SPEAKERS, isSpeaker, nextChat, resetChats } from './talk';

describe('talking to the family and pets', () => {
  beforeEach(() => resetChats());

  it('gives the next tip each time, then starts over', () => {
    const chats = SPEAKERS.grandpa.chats;
    const seen = chats.map(() => nextChat('grandpa').pages);
    expect(seen).toEqual(chats);
    expect(nextChat('grandpa').pages).toEqual(chats[0]);
  });

  it('keeps each speaker on their own count', () => {
    nextChat('mum');
    expect(nextChat('pochi').pages).toEqual(SPEAKERS.pochi.chats[0]);
    expect(nextChat('mum').pages).toEqual(SPEAKERS.mum.chats[1]);
  });

  it('puts the real numbers in the tips', () => {
    const all = Object.values(SPEAKERS).flatMap((s) => s.chats.flat()).join(' ');
    expect(all).toContain('within 40 seconds for 3 stars');
    expect(all).toContain('Put back 10 things');
    expect(all).not.toMatch(/undefined|NaN/);
  });

  it('only knows the speakers in the house', () => {
    expect(isSpeaker('mochi')).toBe(true);
    expect(isSpeaker('toString')).toBe(false);
    expect(isSpeaker(3)).toBe(false);
  });
});

describe('tips for young players without a clock', () => {
  beforeEach(() => resetChats());

  it('never mention the clock or stars for speed', () => {
    const untimed = Object.keys(SPEAKERS).flatMap((id) => {
      const s = SPEAKERS[id as keyof typeof SPEAKERS];
      return (s.untimedChats ?? s.chats).flat();
    });
    expect(untimed.join(' ')).not.toMatch(/seconds|minutes|clock stops|fastest/);
  });

  it('uses the relaxed tips only when untimed', () => {
    expect(nextChat('grandpa', false).pages).toEqual(SPEAKERS.grandpa.untimedChats![0]);
    resetChats();
    expect(nextChat('grandpa', true).pages).toEqual(SPEAKERS.grandpa.chats[0]);
  });
});
