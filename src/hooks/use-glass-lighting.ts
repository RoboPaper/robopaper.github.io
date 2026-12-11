import { useEffect } from "react";
/** Delegated visual updates: one pointer listener and one event-driven frame, no React state. */
export function useGlassLighting() {
  useEffect(() => {
    const fine = matchMedia("(hover: hover) and (pointer: fine)"),
      wide = matchMedia("(min-width: 1024px)");
    const preferences = [
      "(prefers-reduced-motion: reduce)",
      "(prefers-reduced-transparency: reduce)",
      "(prefers-contrast: more)",
      "(forced-colors: active)",
    ].map((q) => matchMedia(q));
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: {
        saveData?: boolean;
        addEventListener?: (event: string, cb: () => void) => void;
        removeEventListener?: (event: string, cb: () => void) => void;
      };
    };
    const scene = document.querySelector<HTMLElement>(".app-background");
    let active: HTMLElement | null = null,
      bounds: DOMRect | null = null,
      frame = 0,
      attached = false,
      full = false,
      clientX = innerWidth / 2,
      clientY = innerHeight / 2,
      scrollY = 0;
    const surface = (target: EventTarget | null) =>
      target instanceof Element
        ? target.closest<HTMLElement>(
            ".glass-light,.liquid-glass,[data-glass-tilt]",
          )
        : null;
    function clearSurface() {
      for (const key of [
        "--light-strength",
        "--light-x",
        "--light-y",
        "--tilt-x",
        "--tilt-y",
      ])
        active?.style.removeProperty(key);
      active = null;
      bounds = null;
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      clearSurface();
      scene?.style.setProperty("--pointer-opacity", "0");
      scene?.style.setProperty("--space-dx", "0px");
      scene?.style.setProperty("--space-dy", "0px");
    }
    function paint() {
      frame = 0;
      if (document.hidden) return;
      if (active && bounds) {
        active.style.setProperty("--light-x", `${clientX - bounds.left}px`);
        active.style.setProperty("--light-y", `${clientY - bounds.top}px`);
        active.style.setProperty("--light-strength", "1");
        if (full && active.hasAttribute("data-glass-tilt")) {
          active.style.setProperty(
            "--tilt-x",
            `${Math.max(-1.5, Math.min(1.5, -((clientY - bounds.top) / bounds.height - 0.5) * 3))}deg`,
          );
          active.style.setProperty(
            "--tilt-y",
            `${Math.max(-1.5, Math.min(1.5, ((clientX - bounds.left) / bounds.width - 0.5) * 3))}deg`,
          );
        }
      }
      if (full && scene) {
        scene.style.setProperty("--pointer-px", `${clientX}px`);
        scene.style.setProperty("--pointer-py", `${clientY}px`);
        scene.style.setProperty("--pointer-opacity", ".12");
        scene.style.setProperty(
          "--space-dx",
          `${(clientX / innerWidth - 0.5) * 12}px`,
        );
        scene.style.setProperty(
          "--space-dy",
          `${(clientY / innerHeight - 0.5) * 8 - Math.min(8, scrollY * 0.008)}px`,
        );
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      clientX = event.clientX;
      clientY = event.clientY;
      if (active || full) schedule();
    }
    function enter(event: PointerEvent) {
      const next = surface(event.target);
      if (next === active || event.pointerType !== "mouse") return;
      clearSurface();
      if (next) {
        active = next;
        bounds = next.getBoundingClientRect();
      }
      move(event);
    }
    function leave(event: PointerEvent) {
      if (surface(event.relatedTarget) !== active) clearSurface();
      if (!event.relatedTarget) reset();
    }
    function scroll(event: Event) {
      clearSurface();
      if (
        full &&
        event.target instanceof HTMLElement &&
        event.target.tagName === "MAIN"
      ) {
        scrollY = event.target.scrollTop;
        schedule();
      }
    }
    function sync() {
      const reduced = preferences.some((q) => q.matches),
        low =
          Boolean(device.connection?.saveData) ||
          (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 4) ||
          (device.deviceMemory !== undefined && device.deviceMemory <= 4),
        reading = location.hash.replace(/^#\/?/, "").startsWith("reader"),
        hidden = document.hidden;
      const enabled = fine.matches && !reduced && !hidden;
      full = enabled && wide.matches && !low && !reading;
      const mode = hidden
        ? "hidden"
        : reduced
          ? "reduced"
          : reading
            ? "reading"
            : full
              ? "full"
              : "lite";
      scene?.setAttribute("data-motion", mode);
      document.documentElement.dataset.visualQuality =
        low || !wide.matches || !fine.matches ? "lite" : "full";
      document.documentElement.dataset.visualMotion = mode;
      if (attached !== enabled) {
        attached = enabled;
        for (const [name, listener] of [
          ["pointerover", enter],
          ["pointermove", move],
          ["pointerout", leave],
        ] as const) {
          if (enabled)
            document.addEventListener(name, listener, { passive: true });
          else document.removeEventListener(name, listener);
        }
      }
      reset();
    }
    sync();
    const queries = [fine, wide, ...preferences];
    queries.forEach((q) => q.addEventListener("change", sync));
    device.connection?.addEventListener?.("change", sync);
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("scroll", scroll, {
      passive: true,
      capture: true,
    });
    window.addEventListener("blur", reset);
    window.addEventListener("resize", reset);
    window.addEventListener("hashchange", sync);
    return () => {
      reset();
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("scroll", scroll, true);
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", reset);
      window.removeEventListener("hashchange", sync);
      queries.forEach((q) => q.removeEventListener("change", sync));
      device.connection?.removeEventListener?.("change", sync);
      delete document.documentElement.dataset.visualMotion;
      delete document.documentElement.dataset.visualQuality;
    };
  }, []);
}
