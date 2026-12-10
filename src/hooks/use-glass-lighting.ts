import { useEffect } from 'react';

/** One delegated listener, active surfaces only; no React renders on pointer movement. */
export function useGlassLighting() {
  useEffect(() => {
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce)');
    const contrast = matchMedia('(prefers-contrast: more)');
    const forcedColors = matchMedia('(forced-colors: active)');
    const queries = [finePointer, reducedMotion, reducedTransparency, contrast, forcedColors];
    let active: HTMLElement | null = null;
    let bounds: DOMRect | null = null;
    let frame = 0;
    let attached = false;
    let x = 0, y = 0;
    const surface = (target: EventTarget | null) => target instanceof Element
      ? target.closest<HTMLElement>('.glass-light, .liquid-glass') : null;
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      active?.style.removeProperty('--light-strength');
      active?.style.removeProperty('--light-x');
      active?.style.removeProperty('--light-y');
      active = null;
      bounds = null;
    }
    function move(event: PointerEvent) {
      if (!active || !bounds || event.pointerType !== 'mouse') return;
      x = event.clientX - bounds.left;
      y = event.clientY - bounds.top;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        active?.style.setProperty('--light-x', `${x}px`);
        active?.style.setProperty('--light-y', `${y}px`);
        active?.style.setProperty('--light-strength', '1');
      });
    }
    function enter(event: PointerEvent) {
      const next = surface(event.target);
      if (next === active) return;
      clear();
      if (!next || event.pointerType !== 'mouse') return;
      active = next;
      bounds = next.getBoundingClientRect();
      move(event);
    }
    function leave(event: PointerEvent) {
      if (surface(event.relatedTarget) !== active) clear();
    }
    function visibility() { if (document.hidden) clear(); }
    function sync() {
      const enabled = finePointer.matches && !queries.slice(1).some(query => query.matches);
      if (enabled === attached) return;
      attached = enabled;
      for (const [event, listener] of [['pointerover', enter], ['pointermove', move], ['pointerout', leave]] as const) {
        if (enabled) document.addEventListener(event, listener, { passive: true });
        else document.removeEventListener(event, listener);
      }
      if (!enabled) clear();
    }
    sync();
    queries.forEach(query => query.addEventListener('change', sync));
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', clear);
    window.addEventListener('resize', clear);
    return () => {
      document.removeEventListener('pointerover', enter);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', leave);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', clear);
      window.removeEventListener('resize', clear);
      queries.forEach(query => query.removeEventListener('change', sync));
      clear();
    };
  }, []);
}
