import { useEffect, useId, useRef, useState } from "react";
import type { ComponentProps } from "react";

/** Static edge-only displacement. Text is a sibling of the optical layer. */
export function LiquidGlassSurface({
  children,
  className = "",
  refract = false,
  ...props
}: ComponentProps<"div"> & { refract?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const id = "glass-" + useId().replace(/:/g, "");
  const [map, setMap] = useState<{
    url: string;
    width: number;
    height: number;
    scale: number;
  }>();
  useEffect(() => {
    const element = host.current;
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if (
      innerWidth < 1024 ||
      !matchMedia("(hover:hover) and (pointer:fine)").matches ||
      device.connection?.saveData ||
      (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 4) ||
      (device.deviceMemory !== undefined && device.deviceMemory <= 4)
    )
      return;
    if (
      !element ||
      !refract ||
      !/Chrome\//.test(navigator.userAgent) ||
      !CSS.supports("backdrop-filter", "url(#test)")
    )
      return;
    if (
      [
        "(prefers-reduced-motion: reduce)",
        "(prefers-reduced-transparency: reduce)",
        "(prefers-contrast: more)",
        "(forced-colors: active)",
      ].some((query) => matchMedia(query).matches)
    )
      return;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (
          document.hidden ||
          innerWidth < 1024 ||
          matchMedia("(prefers-reduced-motion:reduce)").matches
        )
          return;
        const width = Math.round(entry.contentRect.width),
          height = Math.round(entry.contentRect.height);
        if (!width || !height || width > 320 || height > 100) return;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) return;
        const image = context.createImageData(width, height);
        const style = getComputedStyle(element);
        const radius = Math.min(
          parseFloat(style.borderTopLeftRadius) || 12,
          height / 2,
          width / 2,
        );
        const rim =
          parseFloat(style.getPropertyValue("--glass-rim-width")) || 5;
        const scale =
          parseFloat(style.getPropertyValue("--glass-refraction")) || 4;
        for (let y = 0; y < height; y++)
          for (let x = 0; x < width; x++) {
            const cx = Math.max(radius, Math.min(width - radius, x));
            const cy = Math.max(radius, Math.min(height - radius, y));
            const dx = x - cx,
              dy = y - cy;
            const length = Math.hypot(dx, dy);
            const distance = radius - length;
            const bend = Math.max(0, 1 - Math.max(0, distance) / rim);
            const offset = (y * width + x) * 4;
            image.data[offset] = 128 + (length ? dx / length : 0) * bend * 112;
            image.data[offset + 1] =
              128 + (length ? dy / length : 0) * bend * 112;
            image.data[offset + 2] = 128;
            image.data[offset + 3] = 255;
          }
        context.putImageData(image, 0, 0);
        setMap({ url: canvas.toDataURL(), width, height, scale });
      });
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [refract]);
  return (
    <div
      {...props}
      ref={host}
      className={`glass-surface liquid-glass ${className}`}
      data-refraction={map ? "edge" : "css"}
    >
      {map && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          className="glass-definitions"
        >
          <defs>
            <filter
              id={id}
              x="0"
              y="0"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={map.url}
                x="0"
                y="0"
                width={map.width}
                height={map.height}
                preserveAspectRatio="none"
                result="edge"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="edge"
                scale={map.scale}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}
      <div
        className="glass-optics"
        aria-hidden="true"
        style={
          map
            ? {
                backdropFilter: `blur(var(--glass-blur)) saturate(120%) url(#${id})`,
              }
            : undefined
        }
      />
      {children}
    </div>
  );
}
