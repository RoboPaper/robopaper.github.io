import { useCallback, useEffect, useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { usePref } from "@/app/preferences";
import {
  NAVIGATION_DEFAULT,
  NAVIGATION_MAX,
  NAVIGATION_MIN,
  navigationWidth,
} from "./navigation-size";
/** One frame per pointer burst; only persist at completion. PDF instances stay mounted. */
export function SidebarResizeHandle() {
  const [saved, setSaved] = usePref("library-width", NAVIGATION_DEFAULT);
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    start: number;
    current: number;
    pointer: number;
  } | null>(null);
  const frame = useRef(0);
  const width = navigationWidth(saved);
  const paint = useCallback((value: number) => {
    const next = navigationWidth(value);
    handle.current
      ?.closest<HTMLElement>("[data-slot=sidebar-wrapper]")
      ?.style.setProperty("--navigation-panel-width", `${next}px`);
    handle.current?.setAttribute("aria-valuenow", String(next));
    return next;
  }, []);
  const finish = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    paint(current.current);
    delete document.documentElement.dataset.sidebarResizing;
    if (handle.current?.hasPointerCapture(current.pointer))
      handle.current.releasePointerCapture(current.pointer);
    setSaved(current.current);
  }, [paint, setSaved]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) finish();
    };
    window.addEventListener("blur", finish);
    window.addEventListener("resize", finish);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      cancelAnimationFrame(frame.current);
      delete document.documentElement.dataset.sidebarResizing;
      window.removeEventListener("blur", finish);
      window.removeEventListener("resize", finish);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [finish]);
  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    const actual = parseFloat(
      getComputedStyle(
        event.currentTarget.closest("[data-slot=sidebar-wrapper]")!,
      ).getPropertyValue("--navigation-panel-width"),
    );
    const start = navigationWidth(actual);
    drag.current = {
      x: event.clientX,
      start,
      current: start,
      pointer: event.pointerId,
    };
    document.documentElement.dataset.sidebarResizing = "true";
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current || drag.current.pointer !== event.pointerId) return;
    drag.current.current = navigationWidth(
      drag.current.start + event.clientX - drag.current.x,
    );
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        if (drag.current) paint(drag.current.current);
      });
    event.preventDefault();
  }
  function setWidth(value: number) {
    paint(value);
    setSaved(navigationWidth(value));
  }
  function keydown(event: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 48 : 16;
    setWidth(
      event.key === "Home"
        ? NAVIGATION_MIN
        : event.key === "End"
          ? NAVIGATION_MAX
          : width + (event.key === "ArrowRight" ? step : -step),
    );
  }
  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize library sidebar"
      aria-controls="navigation-panel"
      aria-valuemin={NAVIGATION_MIN}
      aria-valuemax={NAVIGATION_MAX}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize · double-click to reset · Shift + arrows for larger steps"
      className="sidebar-resizer absolute inset-y-0 end-0 z-30 w-3 translate-x-1/2 cursor-col-resize touch-none select-none max-md:hidden group-data-[collapsible=icon]:hidden group-data-[collapsible=offcanvas]:hidden md:block"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onDoubleClick={() => setWidth(NAVIGATION_DEFAULT)}
      onKeyDown={keydown}
    >
      <span className="pointer-events-none absolute inset-y-4 start-1/2 w-px" />
    </div>
  );
}
