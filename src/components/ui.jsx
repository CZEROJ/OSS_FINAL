export function Icon({ name }) {
  return <img className="icon" src={`/planner/${name}.svg`} alt="" aria-hidden="true" />;
}

export function Segments({ options, labels, selected, onChange, label, underline = false }) {
  return <div className={underline ? "todo-view-toggle" : "segments"} style={underline ? { "--tab-count": options.length, "--tab-offset": (options.indexOf(selected) * 100) + "%" } : undefined} role="group" aria-label={label}>
    {options.map((option, index) => <button key={option} type="button" aria-pressed={selected === option} onClick={() => onChange(option)}>{labels?.[index] ?? option}</button>)}
  </div>;
}
