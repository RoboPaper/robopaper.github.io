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
})();
