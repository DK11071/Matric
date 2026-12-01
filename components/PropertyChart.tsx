"use client";

import { useMemo, useState } from "react";
import { formatNumber, formatRange, type Range } from "@/lib/analysis/compute";
import { PROPERTIES, type PropertyKey } from "@/lib/analysis/properties";

export type ChartCandidate = {
  name: string;
  rank: number;
  /** Fixed palette slot, so a material keeps its colour whatever the axes. */
  slot: number;
  properties: Partial<Record<PropertyKey, Range>>;
  index: Range | null;
};

type Props = {
  candidates: ChartCandidate[];
  indexTerms: { property: PropertyKey; exponent: number }[];
  indexGoal: "maximize" | "minimize";
  indexUnit: string;
  reference?: string;
  /** Paid plans can switch axes; free plans see the index axes only. */
  interactive?: boolean;
};

const W = 640;
const H = 420;
const M = { top: 16, right: 20, bottom: 52, left: 70 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

type Scale = { log: boolean; min: number; max: number; ticks: number[]; map: (v: number) => number };

function buildScale(values: number[], log: boolean, length: number, invert: boolean): Scale {
  let min = Math.min(...values);
  let max = Math.max(...values);
  let ticks: number[];
  if (log) {
    const lo = Math.floor(Math.log10(min));
    let hi = Math.ceil(Math.log10(max));
    if (hi - lo < 1) hi = lo + 1;
    min = 10 ** lo;
    max = 10 ** hi;
    ticks = [];
    for (let e = lo; e <= hi; e++) {
      ticks.push(10 ** e);
      // Few decades: add 2 and 5 so the axis has enough labels to read.
      if (hi - lo <= 2 && e < hi) ticks.push(2 * 10 ** e, 5 * 10 ** e);
    }
  } else {
    const span = max - min || Math.abs(max) || 1;
    const step = 10 ** Math.floor(Math.log10(span / 4));
    const nice = [1, 2, 5, 10].map((m) => m * step).find((s) => span / s <= 6) ?? step * 10;
    min = Math.floor((min - span * 0.05) / nice) * nice;
    max = Math.ceil((max + span * 0.05) / nice) * nice;
    ticks = [];
    for (let v = min; v <= max + nice / 2; v += nice) ticks.push(Number(v.toPrecision(6)));
  }
  const t = (v: number) => (log ? (Math.log10(v) - Math.log10(min)) / (Math.log10(max) - Math.log10(min)) : (v - min) / (max - min));
  return { log, min, max, ticks: ticks.sort((a, b) => a - b), map: (v) => (invert ? length * (1 - t(v)) : length * t(v)) };
}

function axisLabel(key: PropertyKey) {
  const p = PROPERTIES[key];
  return `${p.label}, ${p.symbol} (${p.unit})`;
}

export function PropertyChart({ candidates, indexTerms, indexGoal, indexUnit, reference, interactive = true }: Props) {
  // Axes can show any property at least two candidates have.
  const available = useMemo(() => {
    const counts = new Map<PropertyKey, number>();
    for (const c of candidates) for (const key of Object.keys(c.properties) as PropertyKey[]) counts.set(key, (counts.get(key) ?? 0) + 1);
    return (Object.keys(PROPERTIES) as PropertyKey[]).filter((key) => (counts.get(key) ?? 0) >= 2);
  }, [candidates]);

  const [defaultX, defaultY] = useMemo(() => {
    const keys = indexTerms.map((t) => t.property).filter((k) => available.includes(k));
    if (keys.length === 2) {
      const below = indexTerms.find((t) => t.exponent < 0)?.property;
      const x = below && keys.includes(below) ? below : keys[0];
      return [x, keys.find((k) => k !== x)!];
    }
    const x = available.includes("density") ? "density" : available[0];
    const y = keys.find((k) => k !== x) ?? available.find((k) => k !== x) ?? x;
    return [x, y];
  }, [indexTerms, available]);

  const [xKey, setXKey] = useState<PropertyKey>(defaultX);
  const [yKey, setYKey] = useState<PropertyKey>(defaultY);
  const [active, setActive] = useState<string | null>(null);

  const plotted = candidates.filter((c) => c.properties[xKey] && c.properties[yKey]);
  const missing = candidates.filter((c) => !(c.properties[xKey] && c.properties[yKey]));

  if (available.length < 2 || plotted.length === 0) {
    return <p className="hint">Not enough shared property data to plot these candidates.</p>;
  }

  const xLog = PROPERTIES[xKey].indexable;
  const yLog = PROPERTIES[yKey].indexable;
  const x = buildScale(plotted.flatMap((c) => [c.properties[xKey]!.low, c.properties[xKey]!.high]), xLog, PW, false);
  const y = buildScale(plotted.flatMap((c) => [c.properties[yKey]!.low, c.properties[yKey]!.high]), yLog, PH, true);

  // Index guideline: only when the index is exactly these two properties on log axes.
  let guide: { x1: number; y1: number; x2: number; y2: number; better: string } | null = null;
  const termX = indexTerms.find((t) => t.property === xKey);
  const termY = indexTerms.find((t) => t.property === yKey);
  const refCandidate = plotted.find((c) => c.name === reference) ?? plotted[0];
  if (xLog && yLog && termX && termY && indexTerms.length === 2 && refCandidate) {
    // M = y^a · x^b  →  log y = (log M − b·log x) / a
    const a = termY.exponent;
    const b = termX.exponent;
    const logM = a * Math.log10(refCandidate.properties[yKey]!.mid) + b * Math.log10(refCandidate.properties[xKey]!.mid);
    const yAt = (xv: number) => 10 ** ((logM - b * Math.log10(xv)) / a);
    const clamp = (v: number) => Math.min(Math.max(v, y.min), y.max);
    const xAt = (yv: number) => 10 ** ((logM - a * Math.log10(yv)) / b);
    const ends = [x.min, x.max].map((xv) => {
      const yv = yAt(xv);
      return yv >= y.min && yv <= y.max ? { xv, yv } : { xv: xAt(clamp(yv)), yv: clamp(yv) };
    });
    const above = (indexGoal === "maximize") === a > 0;
    guide = {
      x1: x.map(ends[0].xv),
      y1: y.map(ends[0].yv),
      x2: x.map(ends[1].xv),
      y2: y.map(ends[1].yv),
      better: `Materials ${above ? "above" : "below"} the dashed line score better on the index than ${refCandidate.name}.`,
    };
  }

  const activeCandidate = plotted.find((c) => c.name === active);
  const tipX = activeCandidate ? (M.left + x.map(activeCandidate.properties[xKey]!.mid)) / W : 0;
  const tipY = activeCandidate ? (M.top + y.map(activeCandidate.properties[yKey]!.mid)) / H : 0;

  return (
    <div className="chart-block">
      {interactive && <div className="chart-controls">
        <label>
          <span className="label">X axis</span>
          <select className="input" value={xKey} onChange={(e) => setXKey(e.target.value as PropertyKey)}>
            {available.map((key) => (
              <option key={key} value={key}>{PROPERTIES[key].label}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="label">Y axis</span>
          <select className="input" value={yKey} onChange={(e) => setYKey(e.target.value as PropertyKey)}>
            {available.map((key) => (
              <option key={key} value={key}>{PROPERTIES[key].label}</option>
            ))}
          </select>
        </label>
      </div>}

      <div className="chart-frame">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${axisLabel(yKey)} against ${axisLabel(xKey)} for ${plotted.length} candidate materials`}>
          <g transform={`translate(${M.left},${M.top})`}>
            {x.ticks.map((t) => (
              <g key={`x${t}`}>
                <line className="grid-line" x1={x.map(t)} x2={x.map(t)} y1={0} y2={PH} />
                <text className="tick" x={x.map(t)} y={PH + 18} textAnchor="middle">{formatNumber(t)}</text>
              </g>
            ))}
            {y.ticks.map((t) => (
              <g key={`y${t}`}>
                <line className="grid-line" x1={0} x2={PW} y1={y.map(t)} y2={y.map(t)} />
                <text className="tick" x={-8} y={y.map(t) + 4} textAnchor="end">{formatNumber(t)}</text>
              </g>
            ))}
            <text className="axis" x={PW / 2} y={PH + 42} textAnchor="middle">{axisLabel(xKey)}{xLog ? " · log scale" : ""}</text>
            <text className="axis" transform={`translate(${-54} ${PH / 2}) rotate(-90)`} textAnchor="middle">
              {axisLabel(yKey)}{yLog ? " · log" : ""}
            </text>

            {guide && <line className="guide" x1={guide.x1} y1={guide.y1} x2={guide.x2} y2={guide.y2} />}

            {plotted.map((c) => {
              const px = c.properties[xKey]!;
              const py = c.properties[yKey]!;
              const dim = active && active !== c.name;
              return (
                <g key={c.name} className={`series s${c.slot}`} opacity={dim ? 0.3 : 1}>
                  <rect
                    className="range-box"
                    x={x.map(px.low)}
                    y={y.map(py.high)}
                    width={Math.max(2, x.map(px.high) - x.map(px.low))}
                    height={Math.max(2, y.map(py.low) - y.map(py.high))}
                    rx={4}
                  />
                  <circle className="point" cx={x.map(px.mid)} cy={y.map(py.mid)} r={6} />
                  {c.name === reference && (
                    <text className="point-label" x={x.map(px.mid) + 10} y={y.map(py.mid) - 10}>{c.name}</text>
                  )}
                  <circle
                    className="hit"
                    cx={x.map(px.mid)}
                    cy={y.map(py.mid)}
                    r={16}
                    tabIndex={0}
                    aria-label={`${c.name}: ${PROPERTIES[xKey].label} ${formatRange(px)} ${PROPERTIES[xKey].unit}, ${PROPERTIES[yKey].label} ${formatRange(py)} ${PROPERTIES[yKey].unit}`}
                    onMouseEnter={() => setActive(c.name)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(c.name)}
                    onBlur={() => setActive(null)}
                  />
                </g>
              );
            })}
          </g>
        </svg>

        {activeCandidate && (
          <div
            className="chart-tip"
            style={{ left: `${tipX * 100}%`, top: `${tipY * 100}%` }}
            role="tooltip"
          >
            <strong>
              <span className={`swatch s${activeCandidate.slot}`} aria-hidden="true" /> #{activeCandidate.rank} {activeCandidate.name}
            </strong>
            <span>{PROPERTIES[xKey].symbol}: {formatRange(activeCandidate.properties[xKey])} {PROPERTIES[xKey].unit}</span>
            <span>{PROPERTIES[yKey].symbol}: {formatRange(activeCandidate.properties[yKey])} {PROPERTIES[yKey].unit}</span>
            {activeCandidate.index && <span>Index: {formatNumber(activeCandidate.index.mid)} {indexUnit}</span>}
          </div>
        )}
      </div>

      <ul className="legend" aria-label="Materials">
        {candidates.map((c) => (
          <li key={c.name} onMouseEnter={() => setActive(c.name)} onMouseLeave={() => setActive(null)}>
            <span className={`swatch s${c.slot}`} aria-hidden="true" />#{c.rank} {c.name}
          </li>
        ))}
      </ul>
      <p className="hint chart-note">
        Boxes span each material&apos;s typical range; dots mark the geometric mean.
        {guide ? ` ${guide.better}` : ""}
        {missing.length > 0 ? ` Not plotted (no data for these axes): ${missing.map((c) => c.name).join(", ")}.` : ""}
      </p>
    </div>
  );
}
