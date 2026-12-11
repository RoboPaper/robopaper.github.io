try {
  const saved = localStorage.getItem('rpn:theme');
  const theme = ['dark', 'light', 'system'].includes(saved) ? saved : 'dark';
  document.documentElement.dataset.theme = theme === 'system'
    ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')
    : theme;
} catch {
  document.documentElement.dataset.theme = 'dark';
}
