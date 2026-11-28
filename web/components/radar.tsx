"use client";

import React from "react";

export interface RadarSeries {
  name: string;
  color: string;
  values: number[];
  fill?: boolean;
  dashed?: boolean;
}

export function Radar({
  labels,
  series,
  size = 360,
  showLegend = true,
}: {
  labels: string[];
  series: RadarSeries[];
  size?: number;
  showLegend?: boolean;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.30;
  const n = labels.length;
  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const point = (i: number, ratio: number) => {
    const a = angle(i);
    return [cx + Math.cos(a) * r * ratio, cy + Math.sin(a) * r * ratio] as const;
  };
  const ringPoly = (ratio: number) =>
    labels.map((_, i) => point(i, ratio)).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  return (
    <div className="w-full flex flex-col items-center">
      <svg width="100%" height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="能力轮廓雷达图">
        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <polygon
            key={ratio}
            points={ringPoly(ratio)}
            fill="none"
            stroke="rgba(23,27,25,.10)"
            strokeWidth="1"
          />
        ))}
        {labels.map((_, i) => {
          const [x, y] = point(i, 1);
          return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(23,27,25,.10)" strokeWidth="1" />;
        })}
        {series.map((s) => {
          const pts = s.values
            .map((v, i) => point(i, Math.max(0.04, Math.min(1, v / 100))))
            .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
            .join(" ");
          return (
            <g key={s.name}>
              <polygon
                points={pts}
                fill={s.fill === false ? "none" : s.color}
                fillOpacity={s.fill === false ? 0 : 0.14}
                stroke={s.color}
                strokeWidth="1.8"
                strokeDasharray={s.dashed ? "4 4" : undefined}
                strokeLinejoin="round"
              />
              {s.values.map((v, i) => {
                const [x, y] = point(i, Math.max(0.04, Math.min(1, v / 100)));
                return <circle key={i} cx={x} cy={y} r="2.6" fill={s.color} />;
              })}
            </g>
          );
        })}
        {labels.map((label, i) => {
          const [x, y] = point(i, 1.25);
          const a = angle(i);
          const cos = Math.cos(a);
          const anchor = Math.abs(cos) < 0.25 ? "middle" : cos > 0 ? "start" : "end";
          return (
            <text
              key={label}
              x={x}
              y={y}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize={size > 300 ? 10.5 : 9}
              fill="var(--muted)"
              fontFamily="var(--font-body)"
            >
              {label}
            </text>
          );
        })}
      </svg>
      {showLegend && (
        <div className="flex flex-wrap items-center justify-center gap-4 mt-1">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-2 text-[12px] text-[var(--ink-2)]">
              <span className="inline-block w-4 h-[2px]" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
