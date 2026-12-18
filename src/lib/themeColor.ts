export const getThemeColor = () =>
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content;

// Replaces the <meta> element instead of editing its content in place. iOS can ignore an in-place
// edit made after the page has loaded (the status bar keeps its old colour), but re-reads the
// colour when the tag itself is swapped — which is what a mid-session change like logging out needs.
export const setThemeColor = (color: string) => {
  const next = document.createElement('meta');
  next.name = 'theme-color';
  next.content = color;
  const current = document.querySelector('meta[name="theme-color"]');
  if (current) current.replaceWith(next);
  else document.head.appendChild(next);
};

export const isHomeScreenApp = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true ||
  window.matchMedia('(display-mode: standalone)').matches;
