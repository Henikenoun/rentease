import { formatCurrency } from "@/lib/formatters";
import type { ApiClaim, ManagerDashboardSummary } from "@/types/api";

interface ChartPoint {
  label: string;
  value: number;
  expected?: number;
}

function monthLabel(value: string): string {
  const [year, month] = value.split("-").map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat("fr-FR", { month: "short" })
    .format(new Date(Date.UTC(year, month - 1, 1)))
    .replace(".", "");
}

function buildPath(values: number[], width: number, height: number, padding: number): string {
  const max = Math.max(...values, 1);
  const usableWidth = width - padding * 2;
  const usableHeight = height - padding * 2;
  return values
    .map((value, index) => {
      const x =
        values.length === 1
          ? width / 2
          : padding + (index / (values.length - 1)) * usableWidth;
      const y = height - padding - (value / max) * usableHeight;
      return `${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

export function RevenueAreaChart({
  series,
  currency,
}: {
  series: ManagerDashboardSummary["payments"]["series"];
  currency: string;
}) {
  const grouped = new Map<string, ChartPoint>();
  for (const item of series) {
    const current = grouped.get(item.month) ?? {
      label: monthLabel(item.month),
      value: 0,
      expected: 0,
    };
    current.value += Number(item.collected ?? item.amount) || 0;
    current.expected = (current.expected ?? 0) + (Number(item.expected) || 0);
    grouped.set(item.month, current);
  }
  const points = [...grouped.values()];
  const displayPoints =
    points.length > 0
      ? points
      : [
          { label: "—", value: 0 },
          { label: "—", value: 0 },
        ];
  const width = 640;
  const height = 230;
  const padding = 22;
  const values = displayPoints.map((point) => point.value);
  const path = buildPath(values, width, height, padding);
  const areaPath = `${path} L ${width - padding} ${height - padding} L ${padding} ${
    height - padding
  } Z`;
  const total = values.reduce((sum, value) => sum + value, 0);
  const hasExpected = displayPoints.some((point) => (point.expected ?? 0) > 0);
  const expectedPath = hasExpected
    ? buildPath(
        displayPoints.map((point) => point.expected ?? 0),
        width,
        height,
        padding,
      )
    : null;

  return (
    <div className="analytics-chart">
      <div className="analytics-chart__summary">
        <span>
          <small>Total de la période</small>
          <strong>{formatCurrency(total, currency)}</strong>
        </span>
        <span className="chart-legend">
          <i /> Encaissé
          {hasExpected && (
            <>
              <i className="chart-legend__expected" /> Attendu
            </>
          )}
        </span>
      </div>
      <svg
        className="line-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Évolution des encaissements : ${displayPoints
          .map((point) => `${point.label} ${formatCurrency(point.value, currency)}`)
          .join(", ")}`}
      >
        <defs>
          <linearGradient id="dashboard-revenue-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--brand)" stopOpacity=".28" />
            <stop offset="100%" stopColor="var(--brand)" stopOpacity=".01" />
          </linearGradient>
        </defs>
        <g className="line-chart__grid" aria-hidden="true">
          {[0.2, 0.5, 0.8].map((position) => (
            <line
              key={position}
              x1={padding}
              x2={width - padding}
              y1={height * position}
              y2={height * position}
            />
          ))}
        </g>
        <path className="line-chart__area" d={areaPath} />
        {expectedPath && <path className="line-chart__expected" d={expectedPath} />}
        <path className="line-chart__line" d={path} pathLength="1" />
        {displayPoints.map((point, index) => {
          const max = Math.max(...values, 1);
          const x =
            displayPoints.length === 1
              ? width / 2
              : padding + (index / (displayPoints.length - 1)) * (width - padding * 2);
          const y = height - padding - (point.value / max) * (height - padding * 2);
          return (
            <g key={`${point.label}-${index}`}>
              <circle className="line-chart__point" cx={x} cy={y} r="5" />
              <text x={x} y={height - 4} textAnchor="middle">
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const claimLabels: Record<ApiClaim["status"], string> = {
  OPEN: "Nouvelles",
  IN_PROGRESS: "En cours",
  WAITING_TENANT: "En attente",
  RESOLVED: "Résolues",
  CLOSED: "Fermées",
};

const claimColors: Record<ApiClaim["status"], string> = {
  OPEN: "var(--accent)",
  IN_PROGRESS: "var(--brand)",
  WAITING_TENANT: "var(--amber)",
  RESOLVED: "var(--blue)",
  CLOSED: "var(--ink-faint)",
};

export function ClaimsStatusChart({
  values,
}: {
  values: ManagerDashboardSummary["claims"]["byStatus"];
}) {
  const entries = (Object.keys(claimLabels) as ApiClaim["status"][]).map((status) => ({
    status,
    value: values[status] ?? 0,
  }));
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  let cursor = 0;
  const segments = entries.map((entry) => {
    const start = total > 0 ? (cursor / total) * 100 : 0;
    cursor += entry.value;
    const end = total > 0 ? (cursor / total) * 100 : 0;
    return `${claimColors[entry.status]} ${start}% ${end}%`;
  });
  const gradient =
    total > 0 ? `conic-gradient(${segments.join(", ")})` : "var(--surface-muted)";

  return (
    <div className="status-chart">
      <div
        className="status-chart__donut"
        style={{ background: gradient }}
        role="img"
        aria-label={`${total} réclamations réparties par statut`}
      >
        <span>
          <strong>{total}</strong>
          <small>au total</small>
        </span>
      </div>
      <div className="status-chart__legend">
        {entries.map(({ status, value }) => (
          <span key={status}>
            <i style={{ background: claimColors[status] }} />
            <span>{claimLabels[status]}</span>
            <strong>{value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

export function PropertyRevenueBars({
  values,
  currency,
}: {
  values: ManagerDashboardSummary["payments"]["paidByProperty"];
  currency: string;
}) {
  const displayed = values.slice(0, 5);
  const max = Math.max(...displayed.map((item) => Number(item.amount) || 0), 1);

  if (displayed.length === 0) {
    return (
      <p className="chart-empty">
        La répartition apparaîtra dès qu’un premier encaissement sera confirmé.
      </p>
    );
  }

  return (
    <div className="property-bars">
      {displayed.map((item) => {
        const amount = Number(item.amount) || 0;
        return (
          <div key={item.propertyId}>
            <div>
              <span>
                <strong>{item.name}</strong>
                <small>{item.reference}</small>
              </span>
              <strong>{formatCurrency(amount, item.currency || currency)}</strong>
            </div>
            <span className="property-bars__track">
              <i style={{ width: `${Math.max((amount / max) * 100, 4)}%` }} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
