import type { CSSProperties } from 'react';

import type { FocusMode } from '../focus-mode';

const R = 96;
const CIRC = 2 * Math.PI * R;
const VIOLET = '#9a6bff';
const MINT = '#4fe3a8';
const GOLD = '#d9a93a';
/** Every transform inside the 240 box turns or grows about its middle. */
const MIDDLE: CSSProperties = { transformOrigin: '120px 120px' };

const PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  angle: (i * 137.5) % 360,
  delay: (i * 0.53) % 6,
  radius: (3 + (i % 3) * 1.5) / 2,
  seconds: 4 + (i % 4),
}));

interface FocusRingProps {
  /** 0–1, how much of the session has run. */
  pct: number;
  mode: FocusMode;
  /** Second of the current minute, for the lit tick. */
  second: number;
  night: boolean;
  /** The entry's colour, for the idle ring. */
  accent: string;
}

/**
 * The app's timer ring: a progress arc with a glowing head, sixty ticks that light as seconds
 * pass, a slowly turning rune circle, a breathing halo and drifting motes. All of it wakes with
 * the session and settles when it ends.
 */
export function FocusRing({ pct, mode, second, night, accent }: FocusRingProps) {
  const live = mode === 'focus' || mode === 'paused';
  const running = mode === 'focus';
  const done = mode === 'done';
  const arc = done ? MINT : live ? VIOLET : accent;
  const track = night ? '#2a2548' : 'var(--bg-3)';
  const halo = done ? MINT : VIOLET;
  const play = (on: boolean): CSSProperties => ({ animationPlayState: on ? 'running' : 'paused' });

  return (
    <svg viewBox="0 0 240 240" className="h-full w-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="focus-halo">
          <stop offset="0" stopColor={halo} stopOpacity="0.55" />
          <stop offset="1" stopColor={halo} stopOpacity="0" />
        </radialGradient>
      </defs>

      <g
        className="transition-opacity duration-700"
        opacity={running || done ? 1 : mode === 'paused' ? 0.35 : 0}
      >
        <circle
          cx="120"
          cy="120"
          r="90"
          fill="url(#focus-halo)"
          className={running ? 'focus-breathe' : undefined}
          style={MIDDLE}
        />
      </g>

      <circle
        cx="120"
        cy="120"
        r="114"
        fill="none"
        stroke={GOLD}
        strokeOpacity={0.5}
        strokeWidth={1.2}
        strokeDasharray="2 9"
        className="focus-runes transition-opacity duration-700"
        style={{ ...MIDDLE, ...play(running), opacity: live ? 1 : 0 }}
      />

      <g transform="rotate(-90 120 120)" fill="none" strokeLinecap="round">
        <circle cx="120" cy="120" r={R} stroke={track} strokeWidth={10} />
        {/* A wider, fainter pass under the arc stands in for its glow. */}
        {[
          { width: 20, opacity: live || done ? 0.22 : 0 },
          { width: 10, opacity: pct > 0 ? 1 : 0 },
        ].map((pass) => (
          <circle
            key={pass.width}
            cx="120"
            cy="120"
            r={R}
            stroke={arc}
            strokeWidth={pass.width}
            strokeOpacity={pass.opacity}
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - pct)}
            className="transition-[stroke-dashoffset] duration-[900ms]"
          />
        ))}
      </g>

      <g className="transition-opacity duration-700" opacity={live ? 0.8 : 0}>
        {Array.from({ length: 60 }, (_, i) => {
          const angle = (i * 6 * Math.PI) / 180;
          const outer = 120 - (i % 5 ? 78 : 75);
          const inner = 120 - 82;
          // Rounded so the server and the browser print the same numbers.
          const at = (r: number) => ({
            x: Math.round((120 + r * Math.sin(angle)) * 100) / 100,
            y: Math.round((120 - r * Math.cos(angle)) * 100) / 100,
          });
          const a = at(inner);
          const b = at(outer);
          const lit = live && i === second;
          return (
            <line
              key={i}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={lit ? GOLD : live && i < second ? `${VIOLET}8c` : track}
              strokeWidth={lit ? 3 : 2}
              strokeLinecap="round"
            />
          );
        })}
      </g>

      <g
        className="transition-[transform,opacity] duration-[900ms]"
        style={{ ...MIDDLE, transform: `rotate(${pct * 360}deg)`, opacity: live ? 1 : 0 }}
      >
        <circle cx="120" cy={120 - R} r="7" fill="#fff" stroke={VIOLET} strokeWidth={3} />
      </g>

      {live &&
        PARTICLES.map((p, i) => (
          <g key={i} transform={`translate(120 120) rotate(${p.angle})`}>
            <circle
              r={p.radius}
              fill={i % 2 === 0 ? GOLD : VIOLET}
              className="focus-mote"
              style={{
                animationDuration: `${p.seconds}s`,
                animationDelay: `${p.delay}s`,
                ...play(running),
              }}
            />
          </g>
        ))}

      {done &&
        Array.from({ length: 22 }, (_, i) => (
          <g key={i} transform={`translate(120 120) rotate(${(i * 360) / 22})`}>
            <circle
              r="3"
              fill={i % 3 === 0 ? GOLD : MINT}
              className="focus-burst"
              style={{ '--reach': `${-(120 + (i % 3) * 30)}px` } as CSSProperties}
            />
          </g>
        ))}
    </svg>
  );
}
