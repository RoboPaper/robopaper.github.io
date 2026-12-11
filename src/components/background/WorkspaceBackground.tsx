/** A single calm 2D environment, independent of research data and pointer input. */
export function WorkspaceBackground() {
  return (
    <div
      className="app-background premium-environment"
      aria-hidden="true"
      data-motion="lite"
    >
      <div className="environment-wash environment-cool" />
      <div className="environment-wash environment-warm" />
    </div>
  );
}
