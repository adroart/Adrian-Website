/**
 * Opens the private registry by signing in again, so nobody has to find and
 * type the registry secret. The server treats a sign-in from the last ten
 * minutes as the step-up (functions/api/admin/registry-unlock.js): Google
 * brings the administrator straight back to this page, and the page's own
 * "is the registry open?" check opens it.
 */
import { useState } from 'react';
import { signInWithGoogle } from '../../lib/account/authClient';

/** Leave for Google and come back to this same page, where it opens. */
export async function signInAgainToUnlock(): Promise<boolean> {
  try {
    const here = `${window.location.pathname}${window.location.search}`;
    const result = await signInWithGoogle(here);
    return !(result as { error?: unknown } | undefined)?.error;
  } catch {
    return false;
  }
}

export function SignInAgainToUnlock({ className = 'btn btn-primary', label = 'Sign in again to unlock' }: {
  className?: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const go = async () => {
    setBusy(true);
    setFailed(false);
    if (!(await signInAgainToUnlock())) {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => void go()}>
        {busy ? 'Opening Google…' : label}
      </button>
      {failed && (
        <p className="font-sans text-sm text-danger mt-3" role="alert">
          Google sign-in did not open. Sign out and back in from the menu, then come back to this page.
        </p>
      )}
    </>
  );
}
