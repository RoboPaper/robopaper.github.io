// Apply the saved appearance before styles paint, without an inline CSP exception.
(() => {
  let theme = 'dark';
  try {
    const saved = JSON.parse(localStorage.getItem('rp:theme') || 'null');
    if (['light', 'dark', 'system'].includes(saved)) theme = saved;
  } catch { /* Storage is optional. */ }
  const resolved = theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
  document.documentElement.classList.remove('light', 'dark');
  document.documentElement.classList.add(resolved);
  document.documentElement.dataset.theme = resolved;

  // Keep native controls, scrollbars, the address-bar tint and color-scheme in
  // sync with the first paint instead of only after React mounts.
  const metaColorScheme = document.querySelector("meta[name='color-scheme']");
  if (metaColorScheme) metaColorScheme.setAttribute('content', resolved);
  const metaThemeColor = document.querySelector("meta[name='theme-color']");
  if (metaThemeColor) metaThemeColor.setAttribute('content', resolved === 'dark' ? '#0f1011' : '#f6f6f7');
})();
