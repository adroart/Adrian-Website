import { sendSignInCode } from '../../../lib/account/authClient';
import { KEEP } from './copy';

/** Sends the six numbers. Null when the letter left, or else the line that says what went wrong. */
export async function sendSixNumbers(email: string): Promise<string | null> {
  try {
    const { error } = await sendSignInCode(email);
    if (!error) return null;
    if (error.status === 429) return KEEP.tooMany;
    return error.code === 'CODE_NOT_SENT' ? KEEP.letterNotSent : KEEP.unreachable;
  } catch {
    return KEEP.unreachable;
  }
}
