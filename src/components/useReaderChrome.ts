import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

/** One idle clock for the workspace and all PDF shadow roots. No layout changes. */
export function useReaderChrome(root: RefObject<HTMLElement | null>, immersive: boolean, blocked: boolean) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const element = root.current;
    if (!element || !immersive || blocked) return;
    let timer: ReturnType<typeof setTimeout>;
    const busy = () => {
      if (document.querySelector('[data-slot="popover-content"][data-state="open"], [role="dialog"][data-state="open"], [role="menu"]')) return true;
      const focused = document.activeElement;
      if (focused instanceof HTMLElement && focused.closest('.reader-tabs-row, .reader-split-tabbar')) return true;
      if (element.querySelector('.reader-tabs-row:hover, .reader-split-tabbar:hover')) return true;
      return [...element.querySelectorAll('embedpdf-viewer')].some(host => {
        const shadow = host.shadowRoot;
        return Boolean(shadow?.querySelector('[role="dialog"], [role="menu"], [role="toolbar"]:hover, [role="toolbar"]:focus-within')
          || shadow?.activeElement?.matches('input, textarea, select, [contenteditable="true"]'));
      });
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (busy()) { schedule(); return; }
        setIdle(true);
      }, 2500);
    };
    const wake = () => { setIdle(false); schedule(); };
    const events = ['pointermove', 'pointerdown', 'keydown', 'focusin', 'wheel', 'touchstart'] as const;
    events.forEach(name => element.addEventListener(name, wake, { passive: true }));
    const frame = requestAnimationFrame(wake);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); events.forEach(name => element.removeEventListener(name, wake)); };
  }, [root, immersive, blocked]);
  return immersive && !blocked && idle;
}
