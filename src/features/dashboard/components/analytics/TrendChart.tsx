import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface Series {
  key: string;
  name: string;
  /** A CSS colour token, e.g. `var(--mint)`. */
  color: string;
}

interface Props {
  data: ({ day: string } & Record<string, string | number>)[];
  /** The series being read: filled, dotted at its end and labelled. */
  main: Series;
  /** A quieter line to compare against. */
  compare?: Series;
}

interface DotProps {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: Record<string, string | number>;
}

interface TickProps {
  x?: number | string;
  y?: number | string;
  index?: number;
  payload?: { value: string };
}

/** Smooth week trend. `monotone` keeps the curve from dipping below real values. */
export function TrendChart({ data, main, compare }: Props) {
  const last = data.length - 1;

  // Only the two ends carry a number; the tooltip has the rest.
  const renderDot = ({ cx, cy, index, payload }: DotProps) => {
    if (cx === undefined || cy === undefined || (index !== 0 && index !== last)) {
      return <g key={index} />;
    }
    return (
      <g key={index}>
        {index === last && (
          <circle cx={cx} cy={cy} r={4} fill={main.color} stroke="var(--panel)" strokeWidth={2} />
        )}
        <text
          x={cx}
          y={cy - 8}
          textAnchor={index === 0 ? 'start' : 'end'}
          className="fill-[var(--text-hi)] text-[10px] font-bold"
        >
          {payload?.[main.key]}
        </text>
      </g>
    );
  };

  const renderDay = ({ x, y, index, payload }: TickProps) => (
    <text
      x={x}
      y={Number(y) + 10}
      textAnchor="middle"
      className={
        index === last
          ? 'fill-[var(--text-hi)] text-[9px] font-bold'
          : 'fill-[var(--text-lo)] text-[9px]'
      }
    >
      {payload?.value}
    </text>
  );

  return (
    <ResponsiveContainer width="100%" height={120}>
      <ComposedChart data={data} margin={{ top: 18, right: 8, bottom: 0, left: -28 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
        <XAxis dataKey="day" tick={renderDay} tickLine={false} axisLine={false} interval={0} />
        <YAxis
          tick={{ fontSize: 9, fill: 'var(--text-lo)' }}
          tickLine={false}
          axisLine={false}
          tickCount={3}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ stroke: 'var(--border-hi)' }}
          content={({ active, payload, label }) => {
            if (!active || !payload?.length) return null;
            return (
              <div className={tooltip}>
                <div className="mb-0.5 text-[var(--text-lo)]">{label}</div>
                {payload.map((p) => (
                  <div key={String(p.dataKey)} className="flex items-center gap-1.5">
                    <span className="h-[2px] w-2.5" style={{ background: p.color }} />
                    <span className="text-[var(--text-mid)]">{p.name}:</span>
                    <span className="font-bold text-[var(--text-hi)]">{String(p.value)}</span>
                  </div>
                ))}
              </div>
            );
          }}
        />
        {compare && (
          <Line
            type="monotone"
            dataKey={compare.key}
            name={compare.name}
            stroke={compare.color}
            strokeOpacity={0.6}
            strokeWidth={1.5}
            dot={false}
          />
        )}
        <Area
          type="monotone"
          dataKey={main.key}
          name={main.name}
          stroke={main.color}
          strokeWidth={2}
          fill={main.color}
          fillOpacity={0.14}
          dot={renderDot}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

const tooltip =
  'rounded-[var(--r-sm)] border border-[var(--border-hi)] bg-[var(--panel3)] px-2.5 py-1.5 text-[10px] shadow-lg';
