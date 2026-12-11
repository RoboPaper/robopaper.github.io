import { useEffect } from "react";
/** Capability/visibility policy only. No pointer tracking or JavaScript animation loop. */
export function useVisualEnvironment() {
  useEffect(() => {
    const queries = [
      "(min-width:1024px)",
      "(hover:hover) and (pointer:fine)",
      "(prefers-reduced-motion:reduce)",
      "(prefers-reduced-transparency:reduce)",
      "(prefers-contrast:more)",
      "(forced-colors:active)",
    ].map((q) => matchMedia(q));
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: {
        saveData?: boolean;
        addEventListener?: (name: string, fn: () => void) => void;
        removeEventListener?: (name: string, fn: () => void) => void;
      };
    };
    function sync() {
      const low =
        !queries[0].matches ||
        !queries[1].matches ||
        Boolean(device.connection?.saveData) ||
        (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 4) ||
        (device.deviceMemory !== undefined && device.deviceMemory <= 4);
      const reduced = queries.slice(2).some((q) => q.matches);
      const reading = location.hash.replace(/^#\/?/, "").startsWith("reader");
      const mode = document.hidden
        ? "hidden"
        : reduced
          ? "reduced"
          : reading
            ? "reading"
            : low
              ? "lite"
              : "full";
      document
        .querySelector(".app-background")
        ?.setAttribute("data-motion", mode);
      document.documentElement.dataset.visualMotion = mode;
      document.documentElement.dataset.visualQuality = low ? "lite" : "full";
    }
    sync();
    queries.forEach((q) => q.addEventListener("change", sync));
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("hashchange", sync);
    device.connection?.addEventListener?.("change", sync);
    return () => {
      queries.forEach((q) => q.removeEventListener("change", sync));
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("hashchange", sync);
      device.connection?.removeEventListener?.("change", sync);
      delete document.documentElement.dataset.visualMotion;
      delete document.documentElement.dataset.visualQuality;
    };
  }, []);
}
