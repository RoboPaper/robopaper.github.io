import { useRef } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { usePref } from '@/app/preferences';

const MIN = 200;
const MAX = 420;
const DEFAULT = 256;

/** Drag handle for the desktop library sidebar. Width is persisted in pixels. */
export function SidebarResizeHandle() {
  const [saved, setSaved] = usePref('library-width', DEFAULT);
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startWidth: number; current: number } | null>(null);
  const width = Math.min(MAX, Math.max(MIN, Number.isFinite(saved) ? saved : DEFAULT));

  function wrapper() {
    return handle.current?.closest<HTMLElement>('[data-slot=sidebar-wrapper]') ?? null;
  }
  function gapWidth() {
    return wrapper()?.querySelector<HTMLElement>('[data-slot=sidebar-gap]')?.getBoundingClientRect().width ?? width;
  }
  function apply(value: number, commit: boolean) {
    const next = Math.round(Math.min(MAX, Math.max(MIN, value)));
    wrapper()?.style.setProperty('--sidebar-width', `${next}px`);
    if (commit) setSaved(next);
    return next;
  }
  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    drag.current = {startX: event.clientX, startWidth: gapWidth(), current: width};
    document.documentElement.dataset.sidebarResizing = 'true';
    event.currentTarget.setPointerCapture(event.pointerId);
    // Preserve compatibility click/dblclick events in Chromium. touch-none and
    // select-none already prevent scrolling and text selection while dragging.
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    drag.current.current = apply(drag.current.startWidth + event.clientX - drag.current.startX, false);
    event.preventDefault();
  }
  function up(event: PointerEvent<HTMLDivElement>) {
    const current = drag.current?.current;
    if (current === undefined) return;
    drag.current = null;
    delete document.documentElement.dataset.sidebarResizing;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setSaved(current);
  }
  function reset() {
    apply(DEFAULT, true);
  }
  function keydown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    apply(width + (event.key === 'ArrowRight' ? 16 : -16), true);
  }

  return <div ref={handle} role="separator" aria-orientation="vertical" aria-label="Resize library sidebar"
    aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={width} tabIndex={0} title="Drag to resize; double-click to reset"
    className="sidebar-resizer group/resizer absolute inset-y-0 end-0 z-30 w-2 translate-x-1/2 cursor-col-resize touch-none select-none max-md:hidden group-data-[collapsible=icon]:hidden group-data-[collapsible=offcanvas]:hidden md:block"
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={reset} onKeyDown={keydown}>
    <span className="pointer-events-none absolute inset-y-0 end-0 w-px bg-transparent transition-colors" />
  </div>;
}
