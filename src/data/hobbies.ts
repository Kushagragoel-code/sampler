import type { Hobby } from '../types';
import { CREATIVE_HOBBIES } from './hobbiesCreative';
import { ACTIVE_HOBBIES } from './hobbiesActive';

export const HOBBIES: readonly Hobby[] = [...CREATIVE_HOBBIES, ...ACTIVE_HOBBIES];

const BY_ID = new Map(HOBBIES.map((h) => [h.id, h] as const));

export function getHobby(id: string): Hobby | undefined {
  return BY_ID.get(id);
}
