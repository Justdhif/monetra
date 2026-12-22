import { Minus, TrendingDown, TrendingUp } from "lucide-react";

export function MetricSparkline({
  points,
  trend,
  percentageLabel,
}: {
  points: number[];
  trend: "up" | "down" | "flat";
  percentageLabel: string;
}) {
  const safePoints = points.length >= 2 ? points : [0, points[0] ?? 0];
  const min = Math.min(...safePoints);
  const max = Math.max(...safePoints);
  const range = max - min;

  const width = 96;
  const height = 32;
  const padY = 4;
  const usableHeight = height - padY * 2;

  const coords = safePoints.map((value, index) => {
    const x = (index / (safePoints.length - 1)) * width;
    const y =
      range === 0
        ? height / 2
        : height - padY - ((value - min) / range) * usableHeight;
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });

  const linePoints = coords.map((point) => `${point.x},${point.y}`).join(" ");
  const areaPoints = `0,${height} ${linePoints} ${width},${height}`;
  const lastPoint = coords[coords.length - 1];

  const colorClass =
    trend === "up"
      ? "text-income"
      : trend === "down"
        ? "text-expense"
        : "text-muted-foreground";

  return (
    <div className={`mt-4 flex items-end justify-between gap-3 ${colorClass}`}>
      <div className="min-w-0">
        <span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums">
          {trend === "up" ? (
            <TrendingUp aria-hidden="true" className="size-3.5" />
          ) : trend === "down" ? (
            <TrendingDown aria-hidden="true" className="size-3.5" />
          ) : (
            <Minus aria-hidden="true" className="size-3.5" />
          )}
          {percentageLabel}
        </span>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          vs last month
        </p>
      </div>

      <svg
        aria-hidden="true"
        className="h-8 w-24 shrink-0 overflow-visible"
        fill="none"
        viewBox={`0 0 ${width} ${height}`}
      >
        <polygon fill="currentColor" fillOpacity="0.12" points={areaPoints} />
        <polyline
          points={linePoints}
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
        <circle cx={lastPoint.x} cy={lastPoint.y} fill="currentColor" r="2.75" />
      </svg>
    </div>
  );
}
