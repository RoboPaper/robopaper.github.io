// Apply the saved appearance before paint, including native color-scheme and meta.
(() => {
  let theme = 'dark';
  try {
    const saved = localStorage.getItem('rpn:theme');
    if (['dark', 'light', 'system'].includes(saved)) theme = saved;
  } catch { /* Storage is optional. */ }
  const actual = theme === 'system'
    ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    : theme;
  const root = document.documentElement;
  root.dataset.theme = actual;
  root.style.colorScheme = actual;
  const scheme = document.querySelector("meta[name='color-scheme']");
  if (scheme) scheme.setAttribute('content', actual);
  const tint = document.querySelector("meta[name='theme-color']");
  if (tint) tint.setAttribute('content', actual === 'dark' ? '#0f1011' : '#f6f6f7');
})();
