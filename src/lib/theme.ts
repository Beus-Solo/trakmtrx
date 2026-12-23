import { setThemeColor } from './themeColor';

export type ThemePreference = 'light' | 'dark' | 'system';

const KEY = 'trakmtrx-theme';
const PAGE_COLOR = { light: '#f4f4f5', dark: '#000000' };

export const getThemePreference = (): ThemePreference => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch { /* storage can be unavailable */ }
  return 'light';
};

const prefersDark = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

export const isDarkFor = (pref: ThemePreference) => (pref === 'system' ? prefersDark() : pref === 'dark');

/** Applies a preference to the page: the dark class on <html>, and the colour the phone's status bar reads. */
export const applyTheme = (pref: ThemePreference) => {
  const dark = isDarkFor(pref);
  document.documentElement.classList.toggle('dark', dark);
  setThemeColor(dark ? PAGE_COLOR.dark : PAGE_COLOR.light);
};

export const setThemePreference = (pref: ThemePreference) => {
  try { localStorage.setItem(KEY, pref); } catch { /* ignore */ }
  applyTheme(pref);
};

/** Call once at startup: applies the saved choice and follows the phone's appearance when set to Auto. */
export const initTheme = () => {
  applyTheme(getThemePreference());
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (getThemePreference() === 'system') applyTheme('system');
  });
};
