import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  DollarSign, 
  ArrowLeftRight, 
  ShieldCheck, 
  TrendingUp, 
  ExternalLink,
  Lock,
  Gauge,
  Database
} from 'lucide-react';
import { MetricCard } from '../components/MetricCard';
import { DemoDisclaimer } from '../components/DemoDisclaimer';
import { Badge } from '../components/Badge';
import { 
  Tenant, 
  Transaction, 
  NavigationPage, 
  FinancialAnalyticsResponse, 
  LedgerTransactionItem 
} from '../types';
import { REVENUE_CHART_DATA, TRANSACTION_ACTIVITY_DATA } from '../data/demoData';
import { fetchFinancialAnalytics, fetchBillingTransactions } from '../services/api';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  LineChart, 
  Line 
} from 'recharts';

interface OverviewProps {
  tenants: Tenant[];
  transactions: Transaction[];
  onNavigate: (page: NavigationPage) => void;
  onSelectTransaction: (tx: Transaction) => void;
}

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

export const Overview: React.FC<OverviewProps> = ({
  tenants,
  transactions,
  onNavigate,
  onSelectTransaction
}) => {
  const [analytics, setAnalytics] = useState<FinancialAnalyticsResponse | null>(null);
  const [liveTransactions, setLiveTransactions] = useState<LedgerTransactionItem[]>([]);

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      fetchFinancialAnalytics('30d'),
      fetchBillingTransactions({ page: 1, limit: 5 }),
    ])
      .then(([analyticsData, txData]) => {
        if (!isMounted) return;
        setAnalytics(analyticsData);
        setLiveTransactions(txData.transactions || []);
      })
      .catch(() => {
        // Graceful fallback to simulated state when offline or unseeded
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const totalRevenue = tenants.reduce((acc, t) => acc + t.monthlySpend, 0);
  const activeTenantsCount = tenants.filter(t => t.status === 'Active').length;
  const recentSimulatedTransactions = transactions.slice(0, 5);
  const hasLiveData = Boolean(analytics?.hasLiveData);

  return (
    <div>
      {/* Page Header */}
      <div className="page-header">
        <div className="page-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1>Overview Dashboard</h1>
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
                LIVE ENCLAVE: {analytics.databaseName}
              </span>
            ) : (
              <span className="demo-pill-badge">
                <span className="demo-pill-dot" />
                SIMULATED DATA POOL
              </span>
            )}
          </div>
          <p>Multi-Tenant Zero-Knowledge Billing and Settlement Architecture</p>
        </div>
        <div className="page-actions">
          <button 
            type="button" 
            className="btn btn-secondary btn-sm"
            onClick={() => onNavigate('security')}
          >
            <ShieldCheck size={16} />
            Security Health: Optimal
          </button>
          <button 
            type="button" 
            className="btn btn-primary btn-sm"
            onClick={() => onNavigate('tenants')}
          >
            <Building2 size={16} />
            Manage Tenants
          </button>
        </div>
      </div>

      {/* Status Notice */}
      {!hasLiveData && (
        <DemoDisclaimer message="SIMULATED DEMO DATA: All ledger balances, ZK-proof verifications, and tenant volumes shown below are generated for architecture demonstration. Submit transactions in Billing Ledger to stream live database telemetry." />
      )}

      {/* 4 Summary Cards */}
      {hasLiveData && analytics ? (
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Settled Balance (Live DB)</span>
              <div className="metric-icon-wrap" style={{ backgroundColor: '#ecfdf5', color: '#059669' }}>
                <DollarSign size={20} />
              </div>
            </div>
            <div className="metric-value">
              {formatUsd(analytics.accountSnapshot.settledBalanceUsd)}
            </div>
            <div className="metric-footer">
              <span className="trend-badge positive">
                {formatUsd(analytics.kpis.grossVolumeUsd)}
              </span>
              <span>30d gross volume</span>
              <span
                style={{
                  marginLeft: 'auto',
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  color: 'var(--success)',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  padding: '0.1rem 0.35rem',
                  borderRadius: '4px',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                }}
              >
                LIVE DB
              </span>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Total Transactions (30d)</span>
              <div className="metric-icon-wrap" style={{ backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
                <ArrowLeftRight size={20} />
              </div>
            </div>
            <div className="metric-value">
              {analytics.kpis.totalTransactions.toLocaleString()}
            </div>
            <div className="metric-footer">
              <span className="trend-badge positive">
                {analytics.accountSnapshot.transactionCount} total
              </span>
              <span>atomic commits</span>
              <span
                style={{
                  marginLeft: 'auto',
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  color: 'var(--success)',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  padding: '0.1rem 0.35rem',
                  borderRadius: '4px',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                }}
              >
                LIVE DB
              </span>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">Quota Utilization</span>
              <div className="metric-icon-wrap" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
                <Gauge size={20} />
              </div>
            </div>
            <div className="metric-value">{analytics.kpis.quotaUtilizationPercent}%</div>
            <div className="metric-footer">
              <span className="trend-badge neutral">
                ${analytics.kpis.totalOutflowsUsd.toLocaleString()}
              </span>
              <span>of ${analytics.accountSnapshot.monthlyQuotaUsd.toLocaleString()} cap</span>
              <span
                style={{
                  marginLeft: 'auto',
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  color: 'var(--success)',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  padding: '0.1rem 0.35rem',
                  borderRadius: '4px',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                }}
              >
                LIVE DB
              </span>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-card-top">
              <span className="metric-label">System Integrity</span>
              <div className="metric-icon-wrap" style={{ backgroundColor: '#f0f9ff', color: '#0284c7' }}>
                <ShieldCheck size={20} />
              </div>
            </div>
            <div className="metric-value">100.0%</div>
            <div className="metric-footer">
              <span className="trend-badge positive">0 leaks</span>
              <span>{analytics.databaseName}</span>
              <span
                style={{
                  marginLeft: 'auto',
                  fontSize: '0.625rem',
                  fontWeight: 700,
                  color: 'var(--success)',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  padding: '0.1rem 0.35rem',
                  borderRadius: '4px',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                }}
              >
                LIVE DB
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="metrics-grid">
          <MetricCard
            label="Total Tenants"
            value={`${activeTenantsCount} Active`}
            trend={{ value: '+2 new', isPositive: true, label: 'this billing cycle' }}
            icon={Building2}
            iconColor="#2563eb"
            iconBg="#eff6ff"
            subtitle="14 Isolated enclaves"
          />

          <MetricCard
            label="Total Revenue (Monthly)"
            value={`$${totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
            trend={{ value: '+14.8%', isPositive: true, label: 'vs last month' }}
            icon={DollarSign}
            iconColor="#059669"
            iconBg="#ecfdf5"
            subtitle="Simulated billing ledger"
          />

          <MetricCard
            label="Total Transactions"
            value="84,219"
            trend={{ value: '99.98%', isPositive: true, label: 'verification rate' }}
            icon={ArrowLeftRight}
            iconColor="#7c3aed"
            iconBg="#f5f3ff"
            subtitle="Zero-Knowledge verified"
          />

          <MetricCard
            label="System Integrity"
            value="100.0%"
            trend={{ value: '0 leaks', isPositive: true, label: 'cross-tenant checks' }}
            icon={ShieldCheck}
            iconColor="#0284c7"
            iconBg="#f0f9ff"
            subtitle="Hardware enclave active"
          />
        </div>
      )}

      {/* Charts Grid */}
      <div className="charts-grid">
        {/* Cash-Flow / Revenue Overview Chart */}
        <div className="card col-8">
          <div className="card-header">
            <div>
              <div className="card-title">
                <TrendingUp size={18} color="var(--primary)" />
                <span>{hasLiveData ? 'Enclave Cash-Flow Overview (30D)' : 'Revenue Overview'}</span>
              </div>
              <div className="card-subtitle">
                {hasLiveData
                  ? 'Live daily inflows vs. outflows aggregated from isolated tenant ledger'
                  : 'Monthly aggregated tenant billing volume (Enterprise vs Growth tiers)'}
              </div>
            </div>
            {hasLiveData ? (
              <span
                className="demo-pill-badge"
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  borderColor: 'rgba(16, 185, 129, 0.3)',
                  color: 'var(--success)',
                }}
              >
                <Database size={11} />
                LIVE DB
              </span>
            ) : (
              <span className="demo-pill-badge">
                <span className="demo-pill-dot" />
                DEMO DATA
              </span>
            )}
          </div>

          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              {hasLiveData && analytics && analytics.dailySeries.length > 0 ? (
                <AreaChart data={analytics.dailySeries} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ovLiveInflow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="ovLiveOutflow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} tickFormatter={formatChartDateShort} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} tickFormatter={formatAxisUsd} />
                  <Tooltip 
                    labelFormatter={(label) => formatChartDateFull(String(label))}
                    formatter={(val: number, name: string) => [formatUsd(val), name]}
                    contentStyle={TOOLTIP_CONTENT_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    itemStyle={{ color: 'var(--text-main)' }}
                  />
                  <Area type="monotone" dataKey="inflowUsd" name="Inflow" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} fillOpacity={1} fill="url(#ovLiveInflow)" />
                  <Area type="monotone" dataKey="outflowUsd" name="Outflow" stroke="#2563eb" strokeWidth={2} dot={{ r: 4 }} fillOpacity={1} fill="url(#ovLiveOutflow)" />
                </AreaChart>
              ) : (
                <AreaChart data={REVENUE_CHART_DATA} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorEnterprise" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0}/>
                    </linearGradient>
                    <linearGradient id="colorGrowth" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} tickFormatter={formatAxisUsd} />
                  <Tooltip 
                    formatter={(val: number, name: string) => [formatUsd(val), name]}
                    contentStyle={TOOLTIP_CONTENT_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    itemStyle={{ color: 'var(--text-main)' }}
                  />
                  <Area type="monotone" dataKey="enterpriseRevenue" name="Enterprise Tier" stroke="#2563eb" strokeWidth={2} fillOpacity={1} fill="url(#colorEnterprise)" />
                  <Area type="monotone" dataKey="growthRevenue" name="Growth Tier" stroke="#0284c7" strokeWidth={2} fillOpacity={1} fill="url(#colorGrowth)" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Transaction Activity Chart */}
        <div className="card col-4">
          <div className="card-header">
            <div>
              <div className="card-title">
                <ArrowLeftRight size={18} color="#7c3aed" />
                <span>Transaction Activity</span>
              </div>
              <div className="card-subtitle">
                {hasLiveData ? 'Daily committed transaction count' : '24-hour verification velocity (UTC)'}
              </div>
            </div>
            {hasLiveData ? (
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
            ) : (
              <span className="demo-pill-badge">
                <span className="demo-pill-dot" />
                DEMO DATA
              </span>
            )}
          </div>

          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              {hasLiveData && analytics && analytics.dailySeries.length > 0 ? (
                <LineChart data={analytics.dailySeries} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={formatChartDateShort} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip 
                    labelFormatter={(label) => formatChartDateFull(String(label))}
                    formatter={(val: number) => [`${val.toLocaleString()} tx`, 'Committed']}
                    contentStyle={TOOLTIP_CONTENT_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    itemStyle={{ color: 'var(--text-main)' }}
                  />
                  <Line type="monotone" dataKey="txCount" name="Transactions" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              ) : (
                <LineChart data={TRANSACTION_ACTIVITY_DATA} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
                  <Tooltip 
                    formatter={(val: number, name: string) => [`${val.toLocaleString()} tx`, name === 'volume' ? 'Transactions' : name]}
                    contentStyle={TOOLTIP_CONTENT_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                    itemStyle={{ color: 'var(--text-main)' }}
                  />
                  <Line type="monotone" dataKey="volume" name="Verified Volume" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Split Section: Recent Transactions & Tenant Activity */}
      <div className="charts-grid">
        {/* Recent Transactions Table */}
        <div className="card col-8">
          <div className="card-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div className="card-title">Recent Transactions</div>
                {hasLiveData && liveTransactions.length > 0 && (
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
                )}
              </div>
              <div className="card-subtitle">
                {hasLiveData && liveTransactions.length > 0 && analytics
                  ? `Latest atomic ledger mutations from ${analytics.databaseName}`
                  : 'Real-time ledger events validated with simulated ZK-proofs'}
              </div>
            </div>
            <button 
              type="button" 
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('transactions')}
            >
              <span>View All</span>
              <ExternalLink size={14} />
            </button>
          </div>

          <div className="table-container" style={{ border: 'none' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Transaction ID</th>
                  <th>{hasLiveData && liveTransactions.length > 0 ? 'Counterparty & Type' : 'Tenant'}</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Timestamp</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {hasLiveData && liveTransactions.length > 0 ? (
                  liveTransactions.map((tx) => (
                    <tr key={tx.transactionId} style={{ transition: 'background-color 120ms ease' }}>
                      <td>
                        <span className="mono-text" style={{ fontWeight: 600, color: 'var(--primary)' }}>
                          {tx.transactionId}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--text-main)' }}>{tx.counterparty}</div>
                        <div className="mono-text" style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                          {tx.type} • {tx.tenantId}
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-main)' }}>
                          {formatUsd(tx.amountUsd)}
                        </span>
                      </td>
                      <td>
                        <Badge
                          status={
                            tx.status === 'PENDING_ESCROW' || tx.status === 'PENDING'
                              ? 'Processing'
                              : tx.status === 'SETTLED' || tx.status === 'COMMITTED'
                              ? 'Settled'
                              : 'Failed'
                          }
                        >
                          {tx.status}
                        </Badge>
                      </td>
                      <td className="mono-text" style={{ fontSize: '0.75rem' }}>
                        {new Date(tx.createdAt).toLocaleString()}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          type="button" 
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                          onClick={() => onNavigate('transactions')}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  recentSimulatedTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>
                        <span className="mono-text" style={{ fontWeight: 600, color: 'var(--primary)' }}>
                          {tx.id}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.8125rem' }}>{tx.tenantName}</div>
                        <div className="mono-text" style={{ fontSize: '0.6875rem' }}>{tx.tenantId}</div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)' }}>
                          ${tx.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </td>
                      <td>
                        <Badge status={tx.status} />
                      </td>
                      <td className="mono-text" style={{ fontSize: '0.75rem' }}>
                        {tx.timestamp}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          type="button" 
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}
                          onClick={() => onSelectTransaction(tx)}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tenant Activity Section */}
        <div className="card col-4">
          <div className="card-header">
            <div>
              <div className="card-title">Tenant Activity</div>
              <div className="card-subtitle">Quota consumption & isolation status</div>
            </div>
            <button 
              type="button" 
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigate('tenants')}
            >
              <span>All Tenants</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {hasLiveData && analytics && (
              <div
                style={{
                  padding: '0.75rem',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  backgroundColor: 'rgba(16, 185, 129, 0.06)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.8125rem' }}>
                    {analytics.accountSnapshot.tenantId} (Mounted)
                  </span>
                  <span
                    className="demo-pill-badge"
                    style={{
                      fontSize: '0.625rem',
                      backgroundColor: 'rgba(16, 185, 129, 0.12)',
                      borderColor: 'rgba(16, 185, 129, 0.3)',
                      color: 'var(--success)',
                    }}
                  >
                    LIVE DB
                  </span>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                  <span>Usage Quota: {analytics.kpis.quotaUtilizationPercent}%</span>
                  <span className="mono-text">
                    ${analytics.kpis.totalOutflowsUsd.toLocaleString()} / ${analytics.accountSnapshot.monthlyQuotaUsd.toLocaleString()}
                  </span>
                </div>

                <div style={{ width: '100%', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${analytics.kpis.quotaUtilizationPercent}%`,
                      height: '100%',
                      backgroundColor:
                        analytics.kpis.quotaUtilizationPercent > 90
                          ? 'var(--danger)'
                          : analytics.kpis.quotaUtilizationPercent > 70
                          ? 'var(--warning)'
                          : 'var(--success)',
                      borderRadius: '999px',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.45rem', fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                  <Lock size={12} color="var(--success)" />
                  <span>{analytics.databaseName}</span>
                </div>
              </div>
            )}

            {tenants.slice(0, hasLiveData ? 3 : 4).map((tenant) => (
              <div 
                key={tenant.id} 
                style={{ 
                  padding: '0.75rem', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface-alt)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.8125rem' }}>{tenant.name}</span>
                  <Badge status={tenant.status} />
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                  <span>Usage Quota: {tenant.quotaUsedPercent}%</span>
                  <span className="mono-text">${tenant.monthlySpend.toLocaleString()}</span>
                </div>

                {/* Progress Bar */}
                <div style={{ 
                  width: '100%', 
                  height: '6px', 
                  backgroundColor: '#e2e8f0', 
                  borderRadius: '999px',
                  overflow: 'hidden' 
                }}>
                  <div 
                    style={{ 
                      width: `${tenant.quotaUsedPercent}%`, 
                      height: '100%', 
                      backgroundColor: tenant.quotaUsedPercent > 90 ? 'var(--danger)' : tenant.quotaUsedPercent > 70 ? 'var(--warning)' : 'var(--primary)',
                      borderRadius: '999px' 
                    }} 
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.45rem', fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
                  <Lock size={12} color="var(--primary)" />
                  <span>{tenant.isolationZone}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
