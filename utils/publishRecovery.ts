// While a new version of the site is going out, a page file can be missing for
// a moment. The site answers a missing file with the home page, so the browser
// cannot run it, and it may keep that wrong copy for hours. This fetches fresh
// copies and reloads, so a visitor sees a short pause instead of an error.

const KEY = 'publish-recovery';
const WINDOW_MS = 60_000;
/** Pause before each automatic reload. After these, the error screen shows. */
export const RELOAD_WAITS_MS = [0, 3_000];
const REFRESH_LIMIT_MS = 4_000;

/** A page file that could not be loaded, in the wording each browser uses. */
export function isMissingPageFile(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return /dynamically imported module|Importing a module script failed|is not a valid JavaScript MIME type|Unable to preload CSS/i.test(message);
}

export interface RecoveryTools {
  now(): number;
  read(): string | null;
  write(value: string): void;
  wait(ms: number): Promise<void>;
  loadedFiles(): string[];
  refresh(url: string): Promise<unknown>;
  reload(): void;
}

const browserTools = (): RecoveryTools => ({
  now: () => Date.now(),
  read: () => window.sessionStorage.getItem(KEY),
  write: value => window.sessionStorage.setItem(KEY, value),
  wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
  loadedFiles: () => performance.getEntriesByType('resource').map(entry => entry.name),
  refresh: url => fetch(url, { cache: 'reload' }),
  reload: () => window.location.reload(),
});

/**
 * Reloads into working files, at most twice a minute in one tab. Answers false
 * when it will not reload, so the caller shows its error screen.
 */
export async function recoverFromPublish(error: unknown, tools: RecoveryTools = browserTools()): Promise<boolean> {
  if (!isMissingPageFile(error)) return false;
  try {
    const now = tools.now();
    const recent = (tools.read() || '').split(',').map(Number).filter(at => at > 0 && now - at < WINDOW_MS);
    if (recent.length >= RELOAD_WAITS_MS.length) return false;
    // Written before the reload: a tab that cannot remember must not loop.
    tools.write([...recent, now].join(','));
    if (tools.read() !== [...recent, now].join(',')) return false;
    await tools.wait(RELOAD_WAITS_MS[recent.length]);
    const files = [...new Set(tools.loadedFiles())].filter(url => /\/assets\/[^?#]+\.(js|css)$/.test(url));
    await Promise.race([Promise.allSettled(files.map(url => tools.refresh(url))), tools.wait(REFRESH_LIMIT_MS)]);
    tools.reload();
    return true;
  } catch {
    return false;
  }
}
