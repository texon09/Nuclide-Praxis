import type { compute } from "../../lib/gfr/compute";
export function PlasmaChart({ c }: { c: ReturnType<typeof compute> }) {
  const points: [number, number][] = [];
  if (
    c.t1min !== null &&
    c.P1 !== null &&
    c.t1min >= 0 &&
    Number.isFinite(c.P1) &&
    c.P1 > 0
  )
    points.push([c.t1min, c.P1]);
  if (
    c.method === "twopoint" &&
    c.t2min !== null &&
    c.P2 !== null &&
    c.t2min >= 0 &&
    Number.isFinite(c.P2) &&
    c.P2 > 0
  )
    points.push([c.t2min, c.P2]);
  if (!points.length) return null;
  const hasFit =
    c.method === "twopoint" &&
    c.C0 !== null &&
    Number.isFinite(c.C0) &&
    c.C0 > 0 &&
    c.k !== null &&
    c.k > 0;
  const maxT = Math.max(1, ...points.map(([time]) => time)) * 1.12;
  const maxP = Math.max(...points.map(([, p]) => p), hasFit ? c.C0! : 0) * 1.12;
  const x = (t: number) => 55 + (t * 315) / maxT;
  const y = (p: number) => 165 - (p * 138) / maxP;
  const path = hasFit
    ? Array.from({ length: 61 }, (_, i) => {
        const t = (maxT * i) / 60;
        return x(t) + "," + y(c.C0! * Math.exp(-c.k! * t));
      }).join(" ")
    : "";
  return (
    <figure className="plot">
      <figcaption>Plasma concentration (%ID/L)</figcaption>
      <svg
        viewBox="0 0 390 205"
        role="img"
        aria-label="Plasma concentration plotted against minutes after injection"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <path d={"M55 " + y(maxP * t) + "h315"} stroke="var(--line)" />
            <text x="2" y={y(maxP * t) + 4}>
              {(maxP * t).toPrecision(2)}
            </text>
            <text x={x(maxT * t) - 5} y="183">
              {Math.round(maxT * t)}
            </text>
          </g>
        ))}
        {path && (
          <polyline
            points={path}
            fill="none"
            stroke="var(--teal)"
            strokeWidth="2.5"
          />
        )}
        {points.map(([t, p], i) => (
          <circle key={i} cx={x(t)} cy={y(p)} r="5" fill="var(--amber)">
            <title>
              {p.toFixed(4)} %ID/L at {t} min
            </title>
          </circle>
        ))}
        <text x="145" y="202">
          Minutes after injection
        </text>
      </svg>
    </figure>
  );
}
