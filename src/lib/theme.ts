import { setThemeColor } from './themeColor';

export type ThemePreference = 'light' | 'dark';

const KEY = 'trakmtrx-theme';
const PAGE_COLOR = { light: '#f4f4f5', dark: '#000000' };

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export const getThemePreference = (): ThemePreference => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark') return v;
    // There used to be an Auto choice: keep whatever it was showing on this phone.
    if (v === 'system') return prefersDark() ? 'dark' : 'light';
  } catch { /* storage can be unavailable */ }
  return 'light';
};

/** Applies a preference to the page: the dark class on <html>, and the colour the phone's status bar reads. */
export const applyTheme = (pref: ThemePreference) => {
  document.documentElement.classList.toggle('dark', pref === 'dark');
  setThemeColor(PAGE_COLOR[pref]);
};

export const setThemePreference = (pref: ThemePreference) => {
  try { localStorage.setItem(KEY, pref); } catch { /* ignore */ }
  applyTheme(pref);
};

/** Call once at startup: applies the saved choice. */
export const initTheme = () => setThemePreference(getThemePreference());
