// Light / dark theme. The choice ("light", "dark" or "system" = follow the
// device) is saved in localStorage; the <html> element gets class "dark".
// THEME_SCRIPT runs in <head> before the first paint so there's no flash.

export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_KEY = 'wrkld-theme';
const THEME_COLORS = { light: '#f8f9fd', dark: '#0e121b' };

/** Inline, dependency-free copy of apply() for <head>. Keep in sync with apply(). */
export const THEME_SCRIPT = `(function(){try{var c=localStorage.getItem('${THEME_KEY}');var d=c==='dark'||(c!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

const listeners = new Set<() => void>();

function readChoice(): ThemeChoice {
  try {
    const c = localStorage.getItem(THEME_KEY);
    return c === 'light' || c === 'dark' ? c : 'system';
  } catch {
    return 'system';
  }
}

const darkQuery = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null);
const systemDark = () => darkQuery()?.matches ?? false;

function apply(choice: ThemeChoice) {
  const dark = choice === 'dark' || (choice === 'system' && systemDark());
  document.documentElement.classList.toggle('dark', dark);
  // Phone status bar / browser bar colour follows the theme.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? THEME_COLORS.dark : THEME_COLORS.light));
}

export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* private mode: still switch for this visit */
  }
  apply(choice);
  listeners.forEach((l) => l());
}

export function subscribeTheme(listener: () => void) {
  listeners.add(listener);
  const mq = darkQuery();
  const onSystem = () => {
    if (readChoice() === 'system') apply('system');
    listener();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY) {
      apply(readChoice());
      listener();
    }
  };
  mq?.addEventListener('change', onSystem);
  window.addEventListener('storage', onStorage); // another tab changed it
  return () => {
    listeners.delete(listener);
    mq?.removeEventListener('change', onSystem);
    window.removeEventListener('storage', onStorage);
  };
}

export const getThemeChoice = readChoice;
export const getServerThemeChoice = (): ThemeChoice => 'system';
/** Whether the page is dark right now (after the choice and the device setting). */
export const isDarkNow = () => document.documentElement.classList.contains('dark');
