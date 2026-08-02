import { useMemo } from 'react';
import type { SessionDefinition } from '@/types';
import { primarySessionForHour, killzonesForHour } from '@/lib/killzones';

interface SessionRingProps {
  sessionDefs: SessionDefinition[];
  /** signal intensity per hour (0-23), used to drive the heat dots. */
  intensity?: number[];
  size?: number;
  highlightHour?: number | null;
  onHourClick?: (hour: number) => void;
  showLabels?: boolean;
  /** Shows a "most active" readout inside the ring. Default true. */
  showSummary?: boolean;
}

const COLOR_VAR: Record<string, string> = {
  asia: 'var(--asia)',
  london: 'var(--london)',
  ny: 'var(--ny)',
  gold: 'var(--gold)',
};

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const start = polar(cx, cy, r, endDeg);
  const end = polar(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? 0 : 1;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

/**
 * The signature visual: a 24-hour radial clock. Sessions render as colored bands,
 * killzones as a gold outer arc, and per-hour signal density as heat dots.
 */
export function SessionRing({
  sessionDefs,
  intensity,
  size = 320,
  highlightHour = null,
  onHourClick,
  showLabels = true,
  showSummary = true,
}: SessionRingProps) {
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.46;
  const rSession = size * 0.4;
  const rInner = size * 0.3;
  const rHeat = size * 0.215;

  const sessions = sessionDefs.filter((d) => d.kind === 'session');
  const killzones = sessionDefs.filter((d) => d.kind === 'killzone');

  const totalSignals = useMemo(() => (intensity ? intensity.reduce((a, b) => a + b, 0) : 0), [intensity]);
  const maxIntensity = useMemo(() => (intensity ? Math.max(1, ...intensity) : 1), [intensity]);
  const topHour = useMemo(() => {
    if (!intensity || !totalSignals) return null;
    let best = 0;
    for (let h = 1; h < intensity.length; h++) if ((intensity[h] ?? 0) > (intensity[best] ?? 0)) best = h;
    return intensity[best] > 0 ? best : null;
  }, [intensity, totalSignals]);
  const topLabel = useMemo(() => {
    if (topHour === null) return null;
    const kz = killzonesForHour(topHour, sessionDefs)[0];
    const sess = primarySessionForHour(topHour, sessionDefs);
    return kz?.name ?? sess?.name ?? '—';
  }, [topHour, sessionDefs]);

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label="24-hour killzone ring">
      <defs>
        <filter id="ringGlow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id="ringAmbient" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="var(--gold)" stopOpacity="0" />
          <stop offset="100%" stopColor="var(--gold)" stopOpacity="0.1" />
        </radialGradient>
      </defs>

      <circle cx={cx} cy={cy} r={rOuter + size * 0.05} fill="url(#ringAmbient)" />

      {/* hour tick grid */}
      {Array.from({ length: 24 }, (_, h) => {
        const a1 = (h / 24) * 360;
        const p1 = polar(cx, cy, rInner - 4, a1);
        const p2 = polar(cx, cy, rOuter + 4, a1);
        return <line key={h} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="rgb(var(--border))" strokeWidth={1} />;
      })}

      {/* session bands */}
      {sessions.map((s) => {
        const startDeg = (s.start_hour / 24) * 360;
        const endDegRaw = (s.end_hour / 24) * 360;
        const endDeg = endDegRaw <= startDeg ? endDegRaw + 360 : endDegRaw;
        return (
          <path
            key={s.id}
            d={arcPath(cx, cy, rSession, startDeg, endDeg)}
            fill="none"
            stroke={COLOR_VAR[s.color] ?? 'var(--muted)'}
            strokeWidth={size * 0.05}
            strokeLinecap="butt"
            opacity={0.9}
            filter="url(#ringGlow)"
          />
        );
      })}

      {/* killzone gold arcs (outer ring) */}
      {killzones.map((k) => {
        const startDeg = (k.start_hour / 24) * 360;
        const endDegRaw = (k.end_hour / 24) * 360;
        const endDeg = endDegRaw <= startDeg ? endDegRaw + 360 : endDegRaw;
        return (
          <path
            key={k.id}
            d={arcPath(cx, cy, rOuter, startDeg, endDeg)}
            fill="none"
            stroke="var(--gold)"
            strokeWidth={size * 0.022}
            strokeDasharray="3 4"
            strokeLinecap="round"
            filter="url(#ringGlow)"
          />
        );
      })}

      {/* heat dots per hour — the dominant hour gets a visible ring around it */}
      {intensity &&
        Array.from({ length: 24 }, (_, h) => {
          const mid = ((h + 0.5) / 24) * 360;
          const p = polar(cx, cy, rHeat, mid);
          const v = intensity[h] ?? 0;
          const norm = maxIntensity ? v / maxIntensity : 0;
          const radius = v === 0 ? 1.5 : 3.5 + Math.sqrt(norm) * (size * 0.036);
          const isTop = h === topHour;
          return (
            <g key={h}>
              {isTop && (
                <circle cx={p.x} cy={p.y} r={radius + 5} fill="none" stroke="var(--gold)" strokeWidth={1.5} opacity={0.85} />
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={radius}
                fill="var(--gold)"
                opacity={v === 0 ? 0.18 : 0.55 + norm * 0.45}
                onClick={() => onHourClick?.(h)}
                style={{ cursor: onHourClick ? 'pointer' : undefined }}
                filter={v > 0 ? 'url(#ringGlow)' : undefined}
              />
            </g>
          );
        })}

      {/* highlighted hour marker (explicit selection, distinct from "top hour") */}
      {highlightHour !== null && (
        <path
          d={arcPath(cx, cy, rSession, (highlightHour / 24) * 360, ((highlightHour + 1) / 24) * 360)}
          fill="none"
          stroke="rgb(var(--text))"
          strokeWidth={size * 0.06}
          opacity={0.9}
        />
      )}

      {/* hour labels every 3 hours for readability */}
      {showLabels &&
        [0, 3, 6, 9, 12, 15, 18, 21].map((h) => {
          const p = polar(cx, cy, rOuter + size * 0.085, (h / 24) * 360);
          return (
            <text
              key={h}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={size * 0.028}
              fill="rgb(var(--muted))"
              fontFamily="JetBrains Mono, monospace"
            >
              {String(h).padStart(2, '0')}
            </text>
          );
        })}

      <circle cx={cx} cy={cy} r={rInner - size * 0.06} fill="rgb(var(--surface))" stroke="rgb(var(--border))" />
      {showSummary && (
        <>
          <text x={cx} y={cy - size * 0.03} textAnchor="middle" fontSize={size * 0.075} fontWeight={700} fill="rgb(var(--text))" fontFamily="'Space Grotesk', sans-serif">
            {totalSignals}
          </text>
          <text x={cx} y={cy + size * 0.03} textAnchor="middle" fontSize={size * 0.026} fill="rgb(var(--muted))" letterSpacing="1">
            SIGNALS
          </text>
          {topLabel && (
            <text x={cx} y={cy + size * 0.075} textAnchor="middle" fontSize={size * 0.03} fill="var(--gold)" fontFamily="JetBrains Mono, monospace">
              ★ {topLabel}
            </text>
          )}
        </>
      )}
    </svg>
  );
}