/** One decorative scene per application, independent of routes and paper data. */
export function LiquidBackground() {
  return (
    <div
      className="app-background liquid-space"
      aria-hidden="true"
      data-motion="lite"
    >
      <div className="space-auroras">
        <span className="space-orb space-orb-ocean" />
        <span className="space-orb space-orb-mint" />
      </div>
      <div className="space-grid" />
      <div className="space-particles" />
      <div className="space-pointer" />
    </div>
  );
}
