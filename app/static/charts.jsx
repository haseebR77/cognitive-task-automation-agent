/* charts.jsx — hand-built SVG/CSS charts + count-up. No chart libraries.
   Exports (window): useCountUp, Donut, AreaChart, BarList, Sparkline */
const { useState: cuState, useEffect: cuEffect, useRef: cuRef } = React;

/* Animated count-up for KPI numbers */
function useCountUp(target, { duration = 1100, decimals = 0, start = 0 } = {}) {
  const [val, setVal] = cuState(start);
  const raf = cuRef(null);
  cuEffect(() => {
    const t0 = performance.now();
    const from = start, to = Number(target) || 0;
    const ease = (p) => 1 - Math.pow(1 - p, 3);
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      setVal(from + (to - from) * ease(p));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);
  const f = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();
  return f;
}

/* Donut — segments draw in sequentially via stroke-dashoffset */
function Donut({ segments, size = 150, stroke = 20, centerLabel, centerSub }) {
  const [draw, setDraw] = cuState(false);
  cuEffect(() => { const id = requestAnimationFrame(() => setDraw(true)); return () => cancelAnimationFrame(id); }, []);
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const cx = size / 2, cy = size / 2;
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  let acc = 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--chart-track)" strokeWidth={stroke} />
      {segments.map((seg, i) => {
        const len = (seg.value / total) * C;
        const startAngle = -90 + (acc / total) * 360;
        acc += seg.value;
        const gap = 2; // tiny gap between segments
        const dash = Math.max(0, len - gap);
        return (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={seg.color} strokeWidth={stroke} strokeLinecap="round"
            transform={`rotate(${startAngle} ${cx} ${cy})`}
            strokeDasharray={`${dash} ${C}`}
            strokeDashoffset={draw ? 0 : dash}
            style={{ transition: `stroke-dashoffset .85s cubic-bezier(.4,0,.2,1) ${i * 0.12}s` }} />
        );
      })}
      {centerLabel != null && (
        <text x={cx} y={cy - 2} textAnchor="middle" className="donut-num tnum">{centerLabel}</text>
      )}
      {centerSub && <text x={cx} y={cy + 15} textAnchor="middle" className="donut-sub">{centerSub}</text>}
    </svg>
  );
}

/* AreaChart — normalized path drawn via pathLength=1 */
function AreaChart({ data, height = 150, accent = "var(--chart-1)", gridLines = 3 }) {
  const [draw, setDraw] = cuState(false);
  cuEffect(() => { const id = requestAnimationFrame(() => setDraw(true)); return () => cancelAnimationFrame(id); }, []);
  const W = 600, H = height, padT = 14, padB = 26, padX = 10;
  const max = Math.max(1, ...data.map((d) => d.value));
  const innerH = H - padT - padB, innerW = W - padX * 2;
  const xf = (i) => padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const yf = (v) => padT + innerH - (v / max) * innerH;
  const pts = data.map((d, i) => [xf(i), yf(d.value)]);
  const line = pts.map((p, i) => (i === 0 ? `M${p[0]},${p[1]}` : `L${p[0]},${p[1]}`)).join(" ");
  const area = `${line} L${xf(data.length - 1)},${padT + innerH} L${xf(0)},${padT + innerH} Z`;
  const gid = "ag" + Math.round(Math.random() * 1e6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="areachart" preserveAspectRatio="none" style={{ width: "100%", height: H }}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: gridLines }).map((_, i) => {
        const y = padT + (innerH / (gridLines - 1)) * i;
        return <line key={i} x1={padX} y1={y} x2={W - padX} y2={y} stroke="var(--chart-grid)" strokeWidth="1" strokeDasharray="2 4" vectorEffect="non-scaling-stroke" />;
      })}
      <path d={area} fill={`url(#${gid})`} style={{ opacity: draw ? 1 : 0, transition: "opacity .8s ease .3s" }} />
      <path d={line} fill="none" stroke={accent} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
        vectorEffect="non-scaling-stroke" pathLength="1"
        style={{ strokeDasharray: 1, strokeDashoffset: draw ? 0 : 1, transition: "stroke-dashoffset 1.1s cubic-bezier(.4,0,.2,1)" }} />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r="3" fill="var(--c-surface)" stroke={accent} strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          style={{ opacity: draw ? 1 : 0, transition: `opacity .3s ease ${0.6 + i * 0.05}s` }} />
      ))}
    </svg>
  );
}

/* BarList — horizontal bars grow on mount */
function BarList({ items }) {
  const [draw, setDraw] = cuState(false);
  cuEffect(() => { const id = requestAnimationFrame(() => setDraw(true)); return () => cancelAnimationFrame(id); }, []);
  const max = Math.max(1, ...items.map((x) => x.value));
  return (
    <div className="barlist">
      {items.map((it, i) => (
        <div className="barrow" key={i}>
          <div className="barrow-head">
            <span className="barrow-dot" style={{ background: it.color }}></span>
            <span className="barrow-label">{it.label}</span>
            <span className="barrow-val tnum">{it.value}</span>
          </div>
          <div className="bartrack">
            <div className="barfill" style={{
              width: draw ? `${(it.value / max) * 100}%` : "0%",
              background: it.color,
              transition: `width .9s cubic-bezier(.4,0,.2,1) ${i * 0.08}s`,
            }}></div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* Sparkline — tiny inline trend */
function Sparkline({ data, color = "var(--accent)", width = 96, height = 30 }) {
  const max = Math.max(1, ...data), min = Math.min(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - 3 - ((v - min) / range) * (height - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <svg width={width} height={height} className="sparkline">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

Object.assign(window, { useCountUp, Donut, AreaChart, BarList, Sparkline });
