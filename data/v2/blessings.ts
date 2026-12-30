/**
 * Adrian's blessing for each piece, by catalogue id: the first thing someone
 * reads when they scan the code beside it (30 December 2026, G89). Only Adrian
 * writes these. A piece with none here shows none; nothing stands in for it.
 */
export const BLESSINGS: Readonly<Record<string, string>> = {};

export const blessingFor = (workId: string): string | null => BLESSINGS[workId] ?? null;
