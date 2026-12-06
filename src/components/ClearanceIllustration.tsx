import { useState } from "react";

const x = (minutes: number) => 46 + (minutes / 300) * 460;
const y = (concentration: number) => 262 - (concentration / 3.6) * 248;

export function ClearanceIllustration() {
  const [sample, setSample] = useState(0.52);
  const k = Math.log(1 / sample) / (240 - 120);
  const intercept = Math.exp(k * 120);
  const halfTime = Math.LN2 / k;
  const curve = Array.from({ length: 61 }, (_, index) => {
    const time = index * 5;
    return [x(time), y(intercept * Math.exp(-k * time))].join(",");
  }).join(" ");

  return (
    <figure className="hero-figure">
      <figcaption>Plasma clearance curve</figcaption>
      <svg
        viewBox="0 0 520 300"
        role="img"
        aria-label="Illustrative relative plasma concentration over time, with samples at two and four hours"
      >
        {[0, 1.2, 2.4, 3.6].map((value) => (
          <g key={value}>
            <path d={`M46 ${y(value)}H506`} />
            <text x="39" y={y(value) + 4} textAnchor="end">
              {value.toFixed(1)}
            </text>
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5].map((hour) => (
          <g key={hour}>
            <path d={`M${x(hour * 60)} 14V262`} />
            <text x={x(hour * 60)} y="280" textAnchor="middle">
              {hour} h
            </text>
          </g>
        ))}
        <polyline
          points={curve}
          fill="none"
          stroke="var(--teal)"
          strokeWidth="3"
        />
        {[
          [120, 1],
          [240, sample],
        ].map(([time, value]) => (
          <circle
            key={time}
            cx={x(time)}
            cy={y(value)}
            r="6"
            fill="var(--panel)"
            stroke="var(--amber)"
            strokeWidth="3"
          />
        ))}
        <text x="260" y="298" textAnchor="middle">
          Time since injection
        </text>
      </svg>
      <dl className="figure-readout">
        <div>
          <dt>k (per min)</dt>
          <dd>{k.toFixed(4)}</dd>
        </div>
        <div>
          <dt>Half-time</dt>
          <dd>{Math.round(halfTime)} min</dd>
        </div>
        <div>
          <dt>Intercept C₀</dt>
          <dd>{intercept.toFixed(2)}</dd>
        </div>
      </dl>
      <label className="figure-control">
        <span>
          4 h sample <b>{sample.toFixed(2)}</b>
        </span>
        <input
          type="range"
          min="0.30"
          max="0.85"
          step="0.01"
          value={sample}
          onChange={(event) => setSample(Number(event.target.value))}
        />
      </label>
      <p>Illustrative relative values. The 2 h sample is fixed at 1.00.</p>
    </figure>
  );
}
