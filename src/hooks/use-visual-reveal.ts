import { useEffect } from "react";
/** One bounded observer. Nothing is hidden while JS, media or observers load. */
export function useVisualReveal() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)"),
      seen = new WeakSet<Element>(),
      watching = new Set<Element>();
    let frame = 0;
    const queued = new Set<HTMLElement>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            if (!reduce.matches)
              (entry.target as HTMLElement).classList.add("visual-revealed");
            observer.unobserve(entry.target);
            watching.delete(entry.target);
          }
      },
      { threshold: 0.08 },
    );
    function collect(root: Element) {
      if (reduce.matches) return;
      for (const el of [root, ...root.querySelectorAll("[data-reveal]")]) {
        if (!el.matches("[data-reveal]") || seen.has(el) || watching.size >= 24)
          continue;
        seen.add(el);
        watching.add(el);
        observer.observe(el);
      }
    }
    collect(document.querySelector(".research-shell") ?? document.body);
    const mutation = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.removedNodes)
          if (node instanceof Element) {
            for (const target of watching)
              if (node === target || node.contains(target)) {
                observer.unobserve(target);
                watching.delete(target);
              }
            for (const target of queued)
              if (node === target || node.contains(target))
                queued.delete(target);
          }
        if (document.hidden || reduce.matches) continue;
        for (const node of record.addedNodes)
          if (
            node instanceof HTMLElement &&
            queued.size < 24 &&
            (node.matches("[data-reveal]") ||
              node.querySelector("[data-reveal]"))
          )
            queued.add(node);
      }
      if (queued.size && !frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          queued.forEach(collect);
          queued.clear();
        });
    });
    const host = document.querySelector(".research-shell");
    if (host) mutation.observe(host, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutation.disconnect();
      queued.clear();
      watching.clear();
    };
  }, []);
}
