import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Rectangle,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarRectangleItem,
  type BarShapeProps,
  type TooltipContentProps,
} from 'recharts';
import { summarizeLatencyMetrics, type LinkLatencyMetric } from './latency.js';

export interface LatencyChartProps {
  readonly metrics: readonly LinkLatencyMetric[];
  readonly themeMode: 'dark' | 'light';
  readonly onSelectPeer?: (peerId: string) => void;
}

function isLinkLatencyMetric(value: unknown): value is LinkLatencyMetric {
  return (
    typeof value === 'object' &&
    value !== null &&
    'connectionId' in value &&
    'estimatedRttMs' in value &&
    'peerName' in value
  );
}

function LatencyTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload || payload.length === 0) return null;
  const rawPayload: unknown = payload[0]?.payload;
  if (!isLinkLatencyMetric(rawPayload)) return null;

  return (
    <div className="latency-tooltip">
      <div className="latency-tooltip-title">{rawPayload.peerName}</div>
      <div className="latency-tooltip-meta">
        {rawPayload.connectionId} · {rawPayload.connectionType} · {rawPayload.status}
      </div>
      <div className="latency-tooltip-grid">
        <span>{rawPayload.source === 'metadata' ? 'Supplied RTT' : 'Est. RTT'}</span>
        <strong>{rawPayload.estimatedRttMs.toFixed(1)} ms</strong>
        <span>One-way delay</span>
        <strong>{rawPayload.oneWayMs.toFixed(1)} ms</strong>
        <span>Fiber / route</span>
        <strong>{rawPayload.distanceKm.toLocaleString()} km</strong>
        <span>Propagation + overhead</span>
        <strong>
          {rawPayload.propagationRttMs.toFixed(1)} + {rawPayload.overheadMs.toFixed(1)} ms
        </strong>
      </div>
    </div>
  );
}

export function LatencyChart({ metrics, themeMode, onSelectPeer }: LatencyChartProps) {
  const summary = useMemo(() => summarizeLatencyMetrics(metrics), [metrics]);
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isLight = themeMode === 'light';
  const gridStroke = isLight ? 'rgba(16, 42, 67, 0.12)' : 'rgba(143, 176, 205, 0.16)';
  const tickColor = isLight ? '#486581' : '#8da6ba';
  const cursorFill = isLight ? 'rgba(54, 184, 223, 0.1)' : 'rgba(54, 184, 223, 0.12)';
  const chartHeight = Math.max(88, Math.min(188, metrics.length * 32 + 28));
  const chartData = useMemo(() => [...metrics], [metrics]);

  if (metrics.length === 0) {
    return (
      <div className="latency-section">
        <div className="details-links-heading">PEER LATENCY</div>
        <p className="empty-state">No connected links to measure.</p>
      </div>
    );
  }

  return (
    <div className="latency-section">
      <div className="latency-header">
        <span className="details-links-heading">
          {summary.allEstimated ? 'ESTIMATED LINK RTT (MS)' : 'LINK LATENCY RTT (MS)'}
        </span>
        <span className="latency-kpi">
          {summary.minMs.toFixed(1)}–{summary.maxMs.toFixed(1)} ms · avg {summary.avgMs.toFixed(1)}
        </span>
      </div>
      <div className="latency-chart-wrap" style={{ height: `${chartHeight}px` }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 2, right: 12, bottom: 2, left: 2 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridStroke} />
            <XAxis
              type="number"
              tick={{ fill: tickColor, fontSize: 9 }}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
              unit="ms"
            />
            <YAxis
              type="category"
              dataKey="peerLabel"
              width={86}
              tick={{ fill: tickColor, fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: cursorFill }}
              content={(tooltipProps: TooltipContentProps) => <LatencyTooltip {...tooltipProps} />}
            />
            <Bar
              dataKey="estimatedRttMs"
              name="RTT"
              barSize={14}
              isAnimationActive={!prefersReducedMotion}
              onClick={(entry: BarRectangleItem) => {
                if (isLinkLatencyMetric(entry.payload)) {
                  onSelectPeer?.(entry.payload.peerId);
                }
              }}
              shape={(shapeProps: BarShapeProps) => {
                const metric = isLinkLatencyMetric(shapeProps.payload)
                  ? shapeProps.payload
                  : undefined;
                return (
                  <Rectangle
                    x={shapeProps.x}
                    y={shapeProps.y}
                    width={shapeProps.width}
                    height={shapeProps.height}
                    radius={[0, 4, 4, 0]}
                    fill={metric?.color ?? '#31bde8'}
                    fillOpacity={shapeProps.isActive ? 1 : 0.88}
                    style={{ cursor: onSelectPeer ? 'pointer' : 'default' }}
                  />
                );
              }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="tiny-muted latency-footnote">
        {summary.allEstimated
          ? 'Distance-derived fiber propagation estimate; not measured live telemetry.'
          : 'Includes supplied dataset latency metadata and distance estimates.'}
      </p>
    </div>
  );
}
