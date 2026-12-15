import React, { useState, useEffect, useCallback } from 'react';
import { 
  TrendingUp, 
  PieChart as PieChartIcon, 
  BarChart3, 
  Layers,
  RefreshCw,
  Database,
  Building2,
  DollarSign,
  Activity,
  Gauge
} from 'lucide-react';
import { DemoDisclaimer } from '../components/DemoDisclaimer';
import { 
  REVENUE_CHART_DATA, 
  MONTHLY_USAGE_DATA, 
  TENANT_EXPENDITURE_DATA 
} from '../data/demoData';
import { fetchFinancialAnalytics } from '../services/api';
import { AnalyticsRange, FinancialAnalyticsResponse } from '../types';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  CartesianGrid 
} from 'recharts';

const RANGE_OPTIONS: Array<{ label: '7D' | '30D' | '90D'; value: AnalyticsRange }> = [
  { label: '7D', value: '7d' },
  { label: '30D', value: '30d' },
  { label: '90D', value: '90d' },
];

const TYPE_COLORS: Record<string, string> = {
  CREDIT: '#10b981',
  CHARGE: '#2563eb',
  ESCROW_HOLD: '#f59e0b',
  SETTLEMENT: '#7c3aed',
};

const formatUsd = (amount: number) =>
  `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatAxisUsd = (value: number) => {
  const abs = Math.abs(value);
  const formatted = `$${abs.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
  return value < 0 ? `-${formatted}` : formatted;
};

const formatChartDateShort = (isoDate: string) => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' });
};

const formatChartDateFull = (isoDate: string) => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

const TOOLTIP_CONTENT_STYLE: React.CSSProperties = {
  backgroundColor: 'var(--bg-surface)',
  borderRadius: '8px',
  border: '1px solid var(--border-subtle)',
  color: 'var(--text-main)',
  boxShadow: 'var(--shadow-md)',
};

const TOOLTIP_LABEL_STYLE: React.CSSProperties = {
  color: 'var(--text-main)',
  fontWeight: 700,
  marginBottom: '4px',
};

export const Analytics: React.FC = () => {
  const [range, setRange] = useState<AnalyticsRange>('30d');
  const [analytics, setAnalytics] = useState<FinancialAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (selectedRange: AnalyticsRange) => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const data = await fetchFinancialAnalytics(selectedRange);
      setAnalytics(data);
    } catch (err: any) {
      setFetchError(err?.message || 'Unable to reach analytics pipeline');
      setAnalytics(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(range);
  }, [range, loadAnalytics]);

  const hasLiveData = Boolean(analytics?.hasLiveData);
  const totalTypeVolume = analytics?.byType.reduce((acc, item) => acc + item.totalAmountUsd, 0) || 0;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div className="page-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1>Analytics & Financial Intelligence</h1>
            {hasLiveData && analytics ? (
              <span
                className="demo-pill-badge"
                style={{
                  backgroundColor: 'rgba(5, 150, 105, 0.1)',
                  borderColor: 'rgba(5, 150, 105, 0.3)',
                  color: 'var(--success)',
                }}
              >
                <span className="demo-pill-dot" style={{ backgroundColor: 'var(--success)' }} />
                LIVE MONGODB AGGREGATION • {analytics.databaseName}
              </span>
            ) : (
              <span className="demo-pill-badge">
                <span className="demo-pill-dot" />
                {isLoading ? 'PROBING PIPELINE...' : 'SIMULATED FALLBACK'}
              </span>
            )}
          </div>
          <p>
            {hasLiveData
              ? 'Single-round-trip MongoDB $facet cash-flow intelligence, type distribution, and counterparty exposure'
              : 'Multi-tenant expenditure distribution, usage telemetry, and zero-knowledge compute trends'}
          </p>
        </div>

        <div className="page-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          {isLoading && analytics && (
            <span
              className="demo-pill-badge"
              style={{
                backgroundColor: 'rgba(37, 99, 235, 0.1)',
                borderColor: 'rgba(37, 99, 235, 0.25)',
                color: 'var(--primary)',
              }}
            >
              <RefreshCw size={12} className="spin" />
              <span>Updating...</span>
            </span>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadAnalytics(range)}
            disabled={isLoading}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            title="Re-run MongoDB $facet aggregation pipeline"
          >
            <RefreshCw size={14} className={isLoading ? 'spin' : ''} />
            <span>{isLoading ? 'Updating...' : 'Refresh'}</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: '2px',
            }}
          >
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                style={{
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: range === opt.value ? 'var(--primary)' : 'transparent',
                  color: range === opt.value ? '#ffffff' : 'var(--text-secondary)',
                }}
                onClick={() => setRange(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Status Banner */}
      {!hasLiveData && !isLoading && (
        <DemoDisclaimer
          message={
            fetchError
              ? `ANALYTICS FALLBACK: Live pipeline unavailable (${fetchError}). Showing simulated multi-tenant enterprise billing datasets.`
              : `NO LIVE TRANSACTIONS IN ${range.toUpperCase()} WINDOW: Your isolated enclave (${analytics?.databaseName || 'tenant DB'}) currently has 0 committed ledger mutations in this range. Seed a batch or submit a transaction in Billing Ledger to activate live MongoDB $facet analytics.`
          }
        />
      )}

      {hasLiveData && analytics ? (
        <div
          style={{
            position: 'relative',
            opacity: isLoading ? 0.6 : 1,
            pointerEvents: isLoading ? 'none' : 'auto',
            transition: 'opacity 180ms ease',
          }}
        >
          {/* Live KPI Cards */}
          <div
            className="metrics-grid"
            style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))' }}
          >
            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Gross Volume ({range.toUpperCase()})</span>
                <span
                  className="demo-pill-badge"
                  style={{
                    fontSize: '0.625rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  LIVE DB
                </span>
              </div>
              <div className="metric-value">{formatUsd(analytics.kpis.grossVolumeUsd)}</div>
              <div className="metric-footer">
                <span className="trend-badge positive">{analytics.kpis.totalTransactions} tx</span>
                <span>committed mutations</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Average Transaction Value</span>
                <span
                  className="demo-pill-badge"
                  style={{
                    fontSize: '0.625rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  LIVE DB
                </span>
              </div>
              <div className="metric-value">{formatUsd(analytics.kpis.avgTransactionUsd)}</div>
              <div className="metric-footer">
                <span className="trend-badge neutral">{analytics.byType.length} types</span>
                <span>$avg across window</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Net Cash Flow</span>
                <span
                  className="demo-pill-badge"
                  style={{
                    fontSize: '0.625rem',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  LIVE DB
                </span>
              </div>
              <div
                className="metric-value"
                style={{
                  color:
                    analytics.kpis.netCashflowUsd >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {analytics.kpis.netCashflowUsd >= 0 ? '+' : '-'}
                {formatUsd(Math.abs(analytics.kpis.netCashflowUsd))}
              </div>
              <div className="metric-footer">
                <span className="trend-badge positive">
                  In ${analytics.kpis.totalInflowsUsd.toLocaleString()}
                </span>
                <span>Out ${analytics.kpis.totalOutflowsUsd.toLocaleString()}</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Quota Utilization</span>
                <Gauge size={16} color="var(--primary)" />
              </div>
              <div className="metric-value">{analytics.kpis.quotaUtilizationPercent}%</div>
              <div className="metric-footer">
                <span
                  className={`trend-badge ${
                    analytics.kpis.quotaUtilizationPercent > 85 ? 'neutral' : 'positive'
                  }`}
                >
                  ${analytics.accountSnapshot.monthlyQuotaUsd.toLocaleString()}
                </span>
                <span>monthly enclave cap</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Total Fees</span>
                <DollarSign size={16} color="#7c3aed" />
              </div>
              <div className="metric-value">{formatUsd(analytics.kpis.totalFeesUsd)}</div>
              <div className="metric-footer">
                <span className="trend-badge neutral">
                  Bal ${analytics.accountSnapshot.settledBalanceUsd.toLocaleString()}
                </span>
                <span>settled reserve</span>
              </div>
            </div>
          </div>

          {/* Live Charts Row 1: Daily Cash-Flow + Volume by Type */}
          <div className="charts-grid">
            <div className="card col-8">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <TrendingUp size={18} color="var(--primary)" />
                    <span>Inflow vs. Outflow Daily Cash-Flow</span>
                  </div>
                  <div className="card-subtitle">
                    Daily MongoDB $dateToString aggregation across {analytics.dailySeries.length} active day(s)
                  </div>
                </div>
                <span
                  className="demo-pill-badge"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  <Database size={11} />
                  LIVE $facet
                </span>
              </div>

              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={analytics.dailySeries}
                    margin={{ top: 10, right: 10, left: 10, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="liveInflowGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="liveOutflowGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border-subtle)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      stroke="#94a3b8"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={formatChartDateShort}
                    />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={formatAxisUsd}
                    />
                    <Tooltip
                      labelFormatter={(label) => formatChartDateFull(String(label))}
                      formatter={(val: number, name: string) => [formatUsd(val), name]}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                    <Legend
                      iconType="circle"
                      wrapperStyle={{ fontSize: '0.8125rem', paddingTop: '10px' }}
                    />
                    <Area
                      type="monotone"
                      dataKey="inflowUsd"
                      name="Inflow"
                      stroke="#10b981"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#10b981' }}
                      fillOpacity={1}
                      fill="url(#liveInflowGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="outflowUsd"
                      name="Outflow"
                      stroke="#2563eb"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#2563eb' }}
                      fillOpacity={1}
                      fill="url(#liveOutflowGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="netUsd"
                      name="Net Cash Flow"
                      stroke="#7c3aed"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 3, fill: '#7c3aed' }}
                      fill="none"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Transaction Volume by Type Donut */}
            <div className="card col-4">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <PieChartIcon size={18} color="#2563eb" />
                    <span>Transaction Volume by Type</span>
                  </div>
                  <div className="card-subtitle">Share of gross volume ({range.toUpperCase()})</div>
                </div>
                <span
                  className="demo-pill-badge"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  LIVE DB
                </span>
              </div>

              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.byType}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                      dataKey="totalAmountUsd"
                      nameKey="type"
                    >
                      {analytics.byType.map((entry) => (
                        <Cell
                          key={entry.type}
                          fill={TYPE_COLORS[entry.type] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: number, name: string) => [formatUsd(val), name]}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.45rem',
                  marginTop: '0.5rem',
                }}
              >
                {analytics.byType.map((item) => {
                  const pct =
                    totalTypeVolume > 0
                      ? ((item.totalAmountUsd / totalTypeVolume) * 100).toFixed(1)
                      : '0.0';
                  return (
                    <div
                      key={item.type}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            backgroundColor: TYPE_COLORS[item.type] || '#64748b',
                          }}
                        />
                        <span className="mono-text" style={{ fontWeight: 600, fontSize: '0.72rem' }}>
                          {item.type}
                        </span>
                        <span style={{ color: 'var(--text-muted)' }}>({item.count})</span>
                      </div>
                      <div className="mono-text" style={{ fontWeight: 600 }}>
                        {formatUsd(item.totalAmountUsd)}{' '}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
                          ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Row 2: Type Bar Comparison & Top Counterparties Table */}
          <div className="charts-grid">
            <div className="card col-6">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <BarChart3 size={18} color="var(--primary)" />
                    <span>Volume Breakdown by Ledger Type</span>
                  </div>
                  <div className="card-subtitle">
                    Aggregated USD volume grouped by double-entry operation type
                  </div>
                </div>
                <span
                  className="demo-pill-badge"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  LIVE DB
                </span>
              </div>

              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={analytics.byType}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border-subtle)"
                      vertical={false}
                    />
                    <XAxis dataKey="type" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={12}
                      tickLine={false}
                      tickFormatter={formatAxisUsd}
                    />
                    <Tooltip
                      formatter={(val: number) => [formatUsd(val), 'Total Volume']}
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                    <Bar dataKey="totalAmountUsd" name="Volume (USD)" radius={[4, 4, 0, 0]}>
                      {analytics.byType.map((entry) => (
                        <Cell
                          key={entry.type}
                          fill={TYPE_COLORS[entry.type] || '#2563eb'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Counterparties Breakdown Table */}
            <div className="card col-6">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <Building2 size={18} color="#7c3aed" />
                    <span>Top Counterparties</span>
                  </div>
                  <div className="card-subtitle">
                    Top 5 entities ranked by total settled & escrowed volume
                  </div>
                </div>
                <span
                  className="demo-pill-badge"
                  style={{
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    borderColor: 'rgba(16, 185, 129, 0.3)',
                    color: 'var(--success)',
                  }}
                >
                  <Activity size={11} />
                  LIVE RANKING
                </span>
              </div>

              <div className="table-container" style={{ border: 'none' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Counterparty</th>
                      <th>Tx Count</th>
                      <th>Volume & Share</th>
                      <th>Last Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.topCounterparties.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}
                        >
                          No counterparties recorded in this range.
                        </td>
                      </tr>
                    ) : (
                      analytics.topCounterparties.map((cp, index) => {
                        const shareBase =
                          analytics.kpis.grossVolumeUsd > 0
                            ? analytics.kpis.grossVolumeUsd
                            : analytics.topCounterparties.reduce((s, item) => s + item.totalVolumeUsd, 0);
                        const sharePct =
                          shareBase > 0
                            ? Math.min(100, (cp.totalVolumeUsd / shareBase) * 100)
                            : 0;

                        return (
                          <tr key={cp.counterparty}>
                            <td className="mono-text" style={{ fontWeight: 700, color: 'var(--text-muted)' }}>
                              {index + 1}
                            </td>
                            <td>
                              <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                                {cp.counterparty}
                              </div>
                            </td>
                            <td>
                              <span className="mono-text" style={{ fontWeight: 600 }}>
                                {cp.count}
                              </span>
                            </td>
                            <td style={{ minWidth: '165px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.5rem', marginBottom: '4px' }}>
                                <span
                                  className="mono-text"
                                  style={{ fontWeight: 700, color: 'var(--primary)' }}
                                >
                                  {formatUsd(cp.totalVolumeUsd)}
                                </span>
                                <span className="mono-text" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                                  {sharePct.toFixed(1)}%
                                </span>
                              </div>
                              <div
                                style={{
                                  width: '100%',
                                  height: '5px',
                                  backgroundColor: 'var(--bg-surface-alt)',
                                  borderRadius: '999px',
                                  overflow: 'hidden',
                                  border: '1px solid var(--border-subtle)',
                                }}
                              >
                                <div
                                  style={{
                                    width: `${sharePct}%`,
                                    height: '100%',
                                    backgroundColor: 'var(--primary)',
                                    borderRadius: '999px',
                                  }}
                                />
                              </div>
                            </td>
                            <td className="mono-text" style={{ fontSize: '0.72rem' }}>
                              {new Date(cp.lastTxAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: '2-digit',
                                year: 'numeric',
                              })}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Simulated Fallback KPI Highlights */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Average Transaction Value</span>
                <span className="demo-pill-badge" style={{ fontSize: '0.625rem' }}>SIMULATED</span>
              </div>
              <div className="metric-value">$6,482.10</div>
              <div className="metric-footer">
                <span className="trend-badge positive">+8.2%</span>
                <span>growth over previous quarter</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Proof Computation Latency</span>
                <span className="demo-pill-badge" style={{ fontSize: '0.625rem' }}>SIMULATED</span>
              </div>
              <div className="metric-value">82.4 ms</div>
              <div className="metric-footer">
                <span className="trend-badge positive">-14.1%</span>
                <span>reduction with Groth16 Turbo</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Monthly ZK Proofs Generated</span>
                <span className="demo-pill-badge" style={{ fontSize: '0.625rem' }}>SIMULATED</span>
              </div>
              <div className="metric-value">3.4M</div>
              <div className="metric-footer">
                <span className="trend-badge positive">+19.5%</span>
                <span>month-over-month volume</span>
              </div>
            </div>

            <div className="metric-card">
              <div className="metric-card-top">
                <span className="metric-label">Enclave Storage Egress</span>
                <span className="demo-pill-badge" style={{ fontSize: '0.625rem' }}>SIMULATED</span>
              </div>
              <div className="metric-value">33.1 TB</div>
              <div className="metric-footer">
                <span className="trend-badge neutral">99.99%</span>
                <span>zero-leak data isolation</span>
              </div>
            </div>
          </div>

          {/* Fallback Charts Row 1 */}
          <div className="charts-grid">
            <div className="card col-8">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <TrendingUp size={18} color="var(--primary)" />
                    <span>Revenue Trends by Subscription Tier</span>
                  </div>
                  <div className="card-subtitle">
                    Aggregate billing volume across Enterprise Enclaves vs Growth Virtual VPCs
                  </div>
                </div>
                <span className="demo-pill-badge">DEMO DATA</span>
              </div>

              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={REVENUE_CHART_DATA} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="anEnterprise" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                      </linearGradient>
                      <linearGradient id="anGrowth" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} tickFormatter={(v) => `$${v / 1000}k`} />
                    <Tooltip 
                      formatter={(val: number) => [`$${val.toLocaleString()}`, '']}
                      contentStyle={{ 
                        backgroundColor: 'var(--bg-surface)', 
                        borderRadius: '8px', 
                        border: '1px solid var(--border-subtle)', 
                        color: 'var(--text-main)',
                        boxShadow: 'var(--shadow-md)' 
                      }}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '0.8125rem', paddingTop: '10px' }} />
                    <Area type="monotone" dataKey="enterpriseRevenue" name="Enterprise Enclave Billing" stroke="#2563eb" strokeWidth={2.5} fillOpacity={1} fill="url(#anEnterprise)" />
                    <Area type="monotone" dataKey="growthRevenue" name="Growth Tier Billing" stroke="#0284c7" strokeWidth={2.5} fillOpacity={1} fill="url(#anGrowth)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card col-4">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <PieChartIcon size={18} color="#2563eb" />
                    <span>Tenant Expenditure</span>
                  </div>
                  <div className="card-subtitle">Distribution of current billing cycle</div>
                </div>
                <span className="demo-pill-badge">DEMO DATA</span>
              </div>

              <div style={{ width: '100%', height: 240 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={TENANT_EXPENDITURE_DATA}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {TENANT_EXPENDITURE_DATA.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(val: number) => [`$${val.toLocaleString()}`, 'Monthly Spend']}
                      contentStyle={{ 
                        backgroundColor: 'var(--bg-surface)', 
                        borderRadius: '8px', 
                        border: '1px solid var(--border-subtle)', 
                        color: 'var(--text-main)',
                        boxShadow: 'var(--shadow-md)' 
                      }}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem' }}>
                {TENANT_EXPENDITURE_DATA.slice(0, 4).map((item) => (
                  <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: item.color }} />
                    <span style={{ color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Fallback Charts Row 2 */}
          <div className="charts-grid">
            <div className="card col-6">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <BarChart3 size={18} color="var(--primary)" />
                    <span>Monthly Enclave Usage & Compute Hours</span>
                  </div>
                  <div className="card-subtitle">Allocated isolated execution time (Hours)</div>
                </div>
                <span className="demo-pill-badge">DEMO DATA</span>
              </div>

              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={MONTHLY_USAGE_DATA} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <Tooltip 
                      formatter={(val: number) => [val.toLocaleString(), 'Compute Hours']}
                      contentStyle={{ 
                        backgroundColor: 'var(--bg-surface)', 
                        borderRadius: '8px', 
                        border: '1px solid var(--border-subtle)', 
                        color: 'var(--text-main)',
                        boxShadow: 'var(--shadow-md)' 
                      }}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                    <Bar dataKey="computeHours" name="Compute Hours" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card col-6">
              <div className="card-header">
                <div>
                  <div className="card-title">
                    <Layers size={18} color="#7c3aed" />
                    <span>Zero-Knowledge Proof Generations (Millions)</span>
                  </div>
                  <div className="card-subtitle">Monthly circuit execution throughput</div>
                </div>
                <span className="demo-pill-badge">DEMO DATA</span>
              </div>

              <div style={{ width: '100%', height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={MONTHLY_USAGE_DATA} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} />
                    <Tooltip 
                      formatter={(val: number) => [`${val}M`, 'Proofs Generated']}
                      contentStyle={{ 
                        backgroundColor: 'var(--bg-surface)', 
                        borderRadius: '8px', 
                        border: '1px solid var(--border-subtle)', 
                        color: 'var(--text-main)',
                        boxShadow: 'var(--shadow-md)' 
                      }}
                      itemStyle={{ color: 'var(--text-main)' }}
                    />
                    <Bar dataKey="zkProofsM" name="ZK Proofs (M)" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
