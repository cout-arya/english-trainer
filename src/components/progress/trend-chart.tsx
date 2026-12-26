"use client";

import { useState } from "react";
import { showDay } from "@/lib/talk/show";
import type { Trend } from "@/lib/trends";

const W = 440;
const H = 176;
const LEFT = 40;
const RIGHT = 52;
const TOP = 14;
const BOTTOM = 28;

/** Round numbers for the scale at the side. */
function ticksFor(max: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100].find((s) => max / s <= 4) ?? 100;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** One measure over time, with the range to aim for behind the line. */
export function TrendChart({ trend }: { trend: Trend }) {
  const { points, low, high, unit, name, aim } = trend;
  const [at, setAt] = useState<number | null>(null);
  const ticks = ticksFor(Math.max(high * 1.15, ...points.map((p) => p.value)));
  const top = ticks.at(-1)!;
  const x = (i: number) => LEFT + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (W - LEFT - RIGHT);
  const y = (value: number) => TOP + (1 - value / top) * (H - TOP - BOTTOM);
  const last = points.length - 1;
  const shown = at === null ? null : points[at];
  const step = (by: number) => setAt(Math.min(last, Math.max(0, (at ?? last) + by)));

  return (
    <figure>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          tabIndex={0}
          aria-label={`${name}, ${unit}: from ${points[0].value} on ${showDay(points[0].day)} to ${points[last].value} on ${showDay(points[last].day)}. Aim for ${aim}. Use the arrow keys to read each one.`}
          className="block h-auto w-full touch-pan-y rounded-md"
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const place = ((event.clientX - box.left) / box.width) * W;
            setAt(points.reduce((best, _, i) => (Math.abs(x(i) - place) < Math.abs(x(best) - place) ? i : best), 0));
          }}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            step(event.key === "ArrowLeft" ? -1 : 1);
          }}
        >
          <rect x={LEFT} width={W - LEFT - RIGHT} y={y(high)} height={y(low) - y(high)} className="fill-interview-soft" />
          {ticks.map((tick) => (
            <g key={tick}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(tick)} y2={y(tick)} className="stroke-line" />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end" className="fill-soft text-[16px] md:text-[12px] tabular-nums">{tick}</text>
            </g>
          ))}
          {at !== null && <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} className="stroke-soft" />}
          <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="stroke-ess" />
          {points.map((p, i) => (i === last || i === at || points.length <= 8) && (
            <circle key={p.id} cx={x(i)} cy={y(p.value)} r={i === last || i === at ? 5 : 4} strokeWidth="2" className="fill-ess stroke-white" />
          ))}
          <text x={x(last) + 10} y={y(points[last].value) + 5} className="fill-ink text-[20px] md:text-[15px] font-bold">{points[last].value}</text>
          <text x={LEFT} y={H - 6} className="fill-soft text-[16px] md:text-[12px]">{showDay(points[0].day).replace(/^\w+, /, "")}</text>
          {last > 0 && <text x={W - RIGHT} y={H - 6} textAnchor="end" className="fill-soft text-[16px] md:text-[12px]">{showDay(points[last].day).replace(/^\w+, /, "")}</text>}
        </svg>
        {shown && (
          <div
            role="status"
            className={`pointer-events-none absolute ${y(shown.value) < H / 2 ? "bottom-[18%]" : "top-0"} z-10 w-max max-w-48 -translate-x-1/2 rounded-md bg-ink px-3 py-1.5 text-[0.9375rem] leading-snug text-white`}
            style={{ left: `${Math.min(80, Math.max(22, (x(at!) / W) * 100))}%` }}
          >
            <strong>{shown.value} {unit}</strong>
            <br />
            {showDay(shown.day)}, {shown.name}
          </div>
        )}
      </div>
      <figcaption className="mt-1 text-[0.9375rem] text-soft">The blue area is the aim: {aim} {unit}.</figcaption>
    </figure>
  );
}
