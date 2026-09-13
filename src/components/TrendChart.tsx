type Point = {
  date: string;
  value: number;
};

export function MiniBarChart({ data, target }: { data: Point[]; target?: number }) {
  const max = Math.max(target ?? 0, ...data.map((point) => point.value), 1);

  return (
    <div className="bar-chart">
      {data.map((point) => (
        <div className="bar-column" key={point.date}>
          <div className="bar-track">
            <span style={{ height: `${Math.max(4, (point.value / max) * 100)}%` }} />
          </div>
          <small>{point.date.slice(5)}</small>
        </div>
      ))}
    </div>
  );
}

export function MiniLineChart({ data }: { data: Point[] }) {
  const values = data.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const width = 280;
  const height = 86;
  const points = data
    .map((point, index) => {
      const x = data.length === 1 ? width / 2 : (index / (data.length - 1)) * width;
      const y = height - ((point.value - min) / range) * (height - 18) - 9;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="line-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="最近7天体重趋势">
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        {data.map((point, index) => {
          const x = data.length === 1 ? width / 2 : (index / (data.length - 1)) * width;
          const y = height - ((point.value - min) / range) * (height - 18) - 9;
          return <circle key={point.date} cx={x} cy={y} r="4.5" />;
        })}
      </svg>
      <div className="chart-labels">
        {data.map((point) => (
          <small key={point.date}>{point.date.slice(5)}</small>
        ))}
      </div>
    </div>
  );
}
