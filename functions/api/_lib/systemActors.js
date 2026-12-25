/**
 * Names the registry writes where a person's account would go, when nobody
 * signed in: the silence itself, and Adrian answering from a letter. They have
 * no account, so nothing may expect to find one behind them.
 */
import { REGISTRY_CONTACT } from './registryMail.js';

export const SILENCE_PASS_ACTOR = {
  userId: 'system-silence-pass',
  email: 'registry-silence@adrianrasmussen.com',
};
/** Adrian's own answer, from the letter that asks for it. */
export const ADRIAN_ACTOR = { userId: 'system-adrian-answer', email: REGISTRY_CONTACT };

export const SYSTEM_ACTOR_IDS = [SILENCE_PASS_ACTOR.userId, ADRIAN_ACTOR.userId];
