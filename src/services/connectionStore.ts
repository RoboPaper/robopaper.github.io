import type { Target } from './github';

export type SavedConnection = { target: Target; token: string };
type Stored = SavedConnection & { version: 1 };

const KEY = 'rp:github-connection';

function parse(raw: string | null): SavedConnection | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<Stored>;
    const target = data.target;
    if (data.version !== 1 || typeof data.token !== 'string' || !data.token || !target) return null;
    const { owner, repo, branch } = target;
    if (![owner, repo, branch].every(value => typeof value === 'string' && value.trim())) return null;
    return { target: { owner: owner!, repo: repo!, branch: branch! }, token: data.token };
  } catch {
    return null;
  }
}

/**
 * Tab-scoped session storage is the default: it survives a refresh but not
 * closing the browser. Local storage is only used after the explicit
 * "Remember this device" opt-in.
 *
 * Both stores are readable by scripts running on this origin. The app keeps a
 * strict CSP and never renders user HTML, but a remembered token is still a
 * bearer credential; only enable it on a trusted device.
 */
export function readSavedConnection(): { value: SavedConnection; persistent: boolean } | null {
  try {
    const persistent = parse(localStorage.getItem(KEY));
    if (persistent) return { value: persistent, persistent: true };
  } catch { /* Storage can be unavailable in private or locked-down contexts. */ }
  try {
    const session = parse(sessionStorage.getItem(KEY));
    if (session) return { value: session, persistent: false };
  } catch { /* Fall back to an in-memory session. */ }
  return null;
}

export function isPersistentConnection() {
  try {
    return Boolean(parse(localStorage.getItem(KEY)));
  } catch {
    return false;
  }
}

export function saveConnection(value: SavedConnection, remember: boolean) {
  const raw = JSON.stringify({ version: 1, ...value } satisfies Stored);
  if (remember) {
    try {
      localStorage.setItem(KEY, raw);
      sessionStorage.removeItem(KEY);
      return true;
    } catch { /* Persistent storage can be denied; use the tab session instead. */ }
  }
  try {
    sessionStorage.setItem(KEY, raw);
    try { localStorage.removeItem(KEY); } catch { /* Ignore unavailable storage. */ }
    return true;
  } catch {
    return false;
  }
}

export function clearConnection() {
  try { localStorage.removeItem(KEY); } catch { /* Ignore unavailable storage. */ }
  try { sessionStorage.removeItem(KEY); } catch { /* Ignore unavailable storage. */ }
}