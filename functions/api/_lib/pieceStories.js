/**
 * Where the stories pieces carry are kept (utils/pieceStories.ts says what they
 * are): one list, piece-stories/index.json, and each recording under
 * piece-stories/recording/. Both sit in ARTWORK_REGISTRY_BACKUP, which the
 * daily safe copies already take out of Cloudflare. No table, no migration.
 */
import { RECORDING_FILES } from '../../../utils/pieceStories.ts';
import { readR2JsonIndex, updateR2JsonIndex } from './r2JsonIndex.js';

const INDEX = 'piece-stories/index.json';

export const recordingKey = (kind, id) => `piece-stories/recording/${id}.${RECORDING_FILES[kind].ext}`;

export async function readPieceStories(env) {
  return (await readR2JsonIndex(env.ARTWORK_REGISTRY_BACKUP, INDEX)).entries;
}

export const updatePieceStories = (env, update) => updateR2JsonIndex(env.ARTWORK_REGISTRY_BACKUP, INDEX, update);
