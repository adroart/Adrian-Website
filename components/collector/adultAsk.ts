/*
 * One question, asked only when it is needed: the registry answers
 * adult_status_required the moment someone first shows something in public
 * the question appears over whatever they were doing, and a yes sends the same
 * request again. Nothing they wrote or ticked is touched either way.
 * (Migration 068.) AdultQuestion.tsx is what they see.
 */
type Ask = () => Promise<boolean>;

let ask: Ask | null = null;

/** The screen that can put the question to someone. Returns how to step down. */
export function offerToAsk(next: Ask): () => void {
  ask = next;
  return () => { if (ask === next) ask = null; };
}

/** True when they said they are 18 or older. False when they did not, or nothing here can ask. */
export async function askAdult(): Promise<boolean> {
  return ask ? ask() : false;
}
