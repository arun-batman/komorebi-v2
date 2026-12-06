export function LightButton({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button className={`btn small light-switch ${on ? 'is-on' : 'is-off'}`} onClick={onToggle} aria-pressed={!on}>
      <span className="switch-plate" aria-hidden>
        <span className="switch-toggle" />
      </span>
      {on ? 'Lights off' : 'Lights on'}
    </button>
  );
}
