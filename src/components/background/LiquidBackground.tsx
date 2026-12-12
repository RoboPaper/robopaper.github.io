/** One decorative scene per application, independent of routes and paper data. */
export function LiquidBackground() {
  return (
    <div className="app-background liquid-space" aria-hidden="true" data-motion="lite">
      <div className="v1-scene-photo" />
      <div className="v1-scene-grade" />
      <div className="v1-scene-vignette" />
    </div>
  );
}
