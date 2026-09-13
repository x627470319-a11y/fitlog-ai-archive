export function MetricCard({
  label,
  value,
  unit,
  tone = "default"
}: {
  label: string;
  value: string | number;
  unit?: string;
  tone?: "default" | "green" | "orange" | "dark";
}) {
  return (
    <div className={`metric-card tone-${tone}`}>
      <span>{label}</span>
      <strong>
        {value}
        {unit ? <small>{unit}</small> : null}
      </strong>
    </div>
  );
}
