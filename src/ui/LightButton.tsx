export function LightButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const label = on ? 'Lights off' : 'Lights on';
  return (
    <button className={`btn small light-switch ${on ? 'is-on' : 'is-off'}`} onClick={onToggle} aria-pressed={!on} aria-label={label}>
      <span className="switch-plate" aria-hidden>
        <span className="switch-toggle" />
      </span>
      <span className="light-label">{label}</span>
    </button>
  );
}
