import React, { useState, useEffect, useCallback } from 'react';
import { 
  Plus, 
  Search, 
  Lock,
  Database,
  ShieldCheck,
  Layers,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Check,
  X
} from 'lucide-react';
import { Tenant, TenantStatus, BillingPlan, IsolationZone, TenantContextData } from '../types';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { DemoDisclaimer } from '../components/DemoDisclaimer';
import { fetchTenantContext, updateTenantProfile } from '../services/api';

interface TenantsPageProps {
  tenants: Tenant[];
  onAddTenant: (tenant: Tenant) => void;
  onToggleStatus: (tenantId: string) => void;
  onShowToast: (msg: string) => void;
}

export const Tenants: React.FC<TenantsPageProps> = ({
  tenants,
  onAddTenant,
  onToggleStatus,
  onShowToast
}) => {
  // Live Active Enclave State
  const [enclaveContext, setEnclaveContext] = useState<TenantContextData | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editQuota, setEditQuota] = useState(250000);
  const [editZone, setEditZone] = useState('');
  const [isSavingEnclave, setIsSavingEnclave] = useState(false);
  const [enclaveBanner, setEnclaveBanner] = useState<{
    type: 'success' | 'error';
    message: string;
    details?: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TenantStatus>('All');
  const [planFilter, setPlanFilter] = useState<'All' | BillingPlan>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTenantDetails, setSelectedTenantDetails] = useState<Tenant | null>(null);

  // Fetch live active enclave context on mount
  const loadEnclaveContext = useCallback(async () => {
    setIsLoadingContext(true);
    try {
      const ctx = await fetchTenantContext();
      setEnclaveContext(ctx);
      if (ctx?.profile) {
        setEditQuota(ctx.profile.monthlyQuotaUsd);
        setEditZone(ctx.profile.isolationZone);
      }
    } catch (err: any) {
      console.warn('Could not load tenant context:', err);
    } finally {
      setIsLoadingContext(false);
    }
  }, []);

  useEffect(() => {
    loadEnclaveContext();
  }, [loadEnclaveContext]);

  const handleOpenEditEnclave = () => {
    if (enclaveContext?.profile) {
      setEditQuota(enclaveContext.profile.monthlyQuotaUsd);
      setEditZone(enclaveContext.profile.isolationZone);
    }
    setIsEditModalOpen(true);
  };

  const handleSaveEnclaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const quota = Number(editQuota);
    if (isNaN(quota) || quota < 0) {
      onShowToast('Monthly quota must be a non-negative number');
      return;
    }
    if (!editZone.trim()) {
      onShowToast('Isolation zone name is required');
      return;
    }

    setIsSavingEnclave(true);
    try {
      const updatedCtx = await updateTenantProfile({
        monthlyQuotaUsd: quota,
        isolationZone: editZone.trim(),
      });
      setEnclaveContext(updatedCtx);
      setIsEditModalOpen(false);
      setEnclaveBanner({
        type: 'success',
        message: 'Active Enclave Configuration Updated in Live Database',
        details: `Monthly Quota updated to $${quota.toLocaleString('en-US')} USD | Isolation Zone set to "${editZone.trim()}". Audited in ${updatedCtx.databaseName}.`,
      });
      onShowToast(`Enclave profile updated in live DB: ${updatedCtx.databaseName}`);
    } catch (err: any) {
      setEnclaveBanner({
        type: 'error',
        message: 'Failed to update enclave profile',
        details: err?.message || 'Database mutation rejected',
      });
      onShowToast(`Update failed: ${err?.message || 'Error'}`);
    } finally {
      setIsSavingEnclave(false);
    }
  };

  // Add Tenant Form State
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    plan: 'Enterprise' as BillingPlan,
    isolationZone: 'Dedicated Enclave' as IsolationZone,
    contactEmail: '',
    allocatedQuota: 1000000
  });

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const filteredTenants = tenants.filter((tenant) => {
    const matchesSearch = 
      tenant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tenant.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tenant.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tenant.contactEmail.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'All' || tenant.status === statusFilter;
    const matchesPlan = planFilter === 'All' || tenant.plan === planFilter;

    return matchesSearch && matchesStatus && matchesPlan;
  });

  const handleOpenAddModal = () => {
    setFormData({
      name: '',
      code: '',
      plan: 'Enterprise',
      isolationZone: 'Dedicated Enclave',
      contactEmail: '',
      allocatedQuota: 1000000
    });
    setFormErrors({});
    setIsModalOpen(true);
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!formData.name.trim()) errors.name = 'Tenant legal name is required';
    if (!formData.code.trim()) errors.code = 'Tenant identifier code is required';
    if (!formData.contactEmail.trim() || !formData.contactEmail.includes('@')) {
      errors.contactEmail = 'A valid security contact email is required';
    }
    return errors;
  };

  const handleCreateTenant = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const newTenant: Tenant = {
      id: `tnt_${Math.random().toString(36).substring(2, 7)}`,
      name: formData.name.trim(),
      code: formData.code.trim().toUpperCase(),
      status: 'Provisioning',
      plan: formData.plan,
      isolationZone: formData.isolationZone,
      createdAt: new Date().toISOString().split('T')[0],
      monthlySpend: 0.00,
      quotaUsedPercent: 0,
      apiRequests: 0,
      contactEmail: formData.contactEmail.trim(),
      zkProofCount: 0
    };

    onAddTenant(newTenant);
    setIsModalOpen(false);
    onShowToast(`Tenant "${newTenant.name}" successfully provisioned into ${newTenant.isolationZone}!`);
  };

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div className="page-title-group">
          <h1>Tenants Management</h1>
          <p>Multi-tenant enclave provisioning and cryptographic isolation boundaries</p>
        </div>
        <div className="page-actions" style={{ display: 'flex', gap: '0.6rem' }}>
          <button 
            type="button" 
            className="btn btn-secondary"
            onClick={handleOpenEditEnclave}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Sliders size={15} />
            <span>Edit Active Enclave</span>
          </button>
          <button 
            type="button" 
            className="btn btn-primary"
            onClick={handleOpenAddModal}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Plus size={16} />
            <span>Add Simulated Tenant</span>
          </button>
        </div>
      </div>

      {/* Active Enclave Configuration (Live DB) Card */}
      <div className="card" style={{ marginBottom: '1.75rem', padding: '1.25rem 1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ShieldCheck size={20} color="var(--primary)" />
                Active Enclave Configuration
              </h2>
              {enclaveContext ? (
                <span 
                  className="demo-pill-badge" 
                  style={{ 
                    backgroundColor: 'rgba(5, 150, 105, 0.1)', 
                    borderColor: 'rgba(5, 150, 105, 0.3)', 
                    color: 'var(--success)' 
                  }}
                >
                  <span className="demo-pill-dot" style={{ backgroundColor: 'var(--success)' }} />
                  LIVE DB: {enclaveContext.databaseName}
                </span>
              ) : (
                <span className="demo-pill-badge">
                  <span className="demo-pill-dot" />
                  CONNECTING TO ENCLAVE...
                </span>
              )}
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
              Cryptographically verified tenant boundaries and live database quota limits enforced per-connection
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={loadEnclaveContext}
              disabled={isLoadingContext}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              title="Refresh active enclave parameters from database"
            >
              <RefreshCw size={13} className={isLoadingContext ? 'spin' : ''} />
              <span>Refresh Probe</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleOpenEditEnclave}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Sliders size={13} />
              <span>Edit Enclave Quota & Zone</span>
            </button>
          </div>
        </div>

        {/* Live Confirmation / Error Banner */}
        {enclaveBanner && (
          <div 
            style={{ 
              marginBottom: '1.25rem', 
              padding: '0.875rem 1rem', 
              borderRadius: 'var(--radius-md)',
              backgroundColor: enclaveBanner.type === 'success' ? 'rgba(16, 185, 129, 0.08)' : 'rgba(239, 68, 68, 0.08)',
              border: `1px solid ${enclaveBanner.type === 'success' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '0.75rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
              {enclaveBanner.type === 'success' ? (
                <CheckCircle2 size={18} color="var(--success)" style={{ marginTop: '2px', flexShrink: 0 }} />
              ) : (
                <AlertTriangle size={18} color="var(--danger)" style={{ marginTop: '2px', flexShrink: 0 }} />
              )}
              <div>
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  {enclaveBanner.message}
                </div>
                {enclaveBanner.details && (
                  <div style={{ fontSize: '0.78125rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {enclaveBanner.details}
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEnclaveBanner(null)}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '2px' }}
              aria-label="Dismiss banner"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Live Enclave Metrics Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.25rem' }}>
          <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
              <span>Mounted Tenant</span>
              <ShieldCheck size={14} color="var(--primary)" />
            </div>
            <div className="mono-text" style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {enclaveContext?.profile?.tenantId || 'tenant_acme'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              {enclaveContext?.profile?.organizationName || 'Acme Financial Corp'}
            </div>
          </div>

          <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
              <span>Isolated Database</span>
              <Database size={14} color="#10b981" />
            </div>
            <div className="mono-text" style={{ fontSize: '0.9375rem', fontWeight: 700, color: '#10b981' }}>
              {enclaveContext?.databaseName || 'ledgerguard_tenant_acme'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Dedicated schema & connection pool
            </div>
          </div>

          <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
              <span>Cryptographic Isolation</span>
              <Lock size={14} color="var(--primary)" />
            </div>
            <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-main)' }}>
              {enclaveContext?.profile?.isolationZone || 'Dedicated Hardware Enclave'}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Plan Tier: <strong style={{ color: 'var(--text-main)' }}>{enclaveContext?.profile?.plan || 'ENTERPRISE'}</strong>
            </div>
          </div>

          <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--text-secondary)', fontSize: '0.75rem', marginBottom: '0.4rem' }}>
              <span>Monthly Enclave Quota</span>
              <Layers size={14} color="var(--primary)" />
            </div>
            <div className="mono-text" style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>
              ${enclaveContext?.profile?.monthlyQuotaUsd?.toLocaleString('en-US') || '250,000'} <span style={{ fontSize: '0.6875rem', fontWeight: 500, color: 'var(--text-muted)' }}>USD</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '4px' }}>
              <Badge status={enclaveContext?.profile?.status || 'ACTIVE'} />
              <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Auto-enforced limit</span>
            </div>
          </div>
        </div>

        {/* Recent Enclave Database Audit Logs Feed */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Clock size={14} color="var(--text-muted)" />
              <span>Live Enclave Audit Trail ({enclaveContext?.recentAuditLogs?.length || 0} events)</span>
            </div>
            <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>
              Recorded to <code>TenantAuditLog</code> in {enclaveContext?.databaseName || 'isolated DB'}
            </span>
          </div>

          {enclaveContext?.recentAuditLogs && enclaveContext.recentAuditLogs.length > 0 ? (
            <div style={{ maxHeight: '200px', overflowY: 'auto', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <table className="data-table" style={{ margin: 0, fontSize: '0.75rem' }}>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Action</th>
                    <th>Actor</th>
                    <th>Audit Metadata</th>
                  </tr>
                </thead>
                <tbody>
                  {enclaveContext.recentAuditLogs.map((log, idx) => (
                    <tr key={log._id || idx}>
                      <td className="mono-text" style={{ fontSize: '0.6875rem', whiteSpace: 'nowrap' }}>
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}{' '}
                        <span style={{ color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleDateString()}</span>
                      </td>
                      <td>
                        <span style={{ 
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '0.15rem 0.45rem', 
                          borderRadius: '4px', 
                          fontSize: '0.6875rem', 
                          fontWeight: 700, 
                          backgroundColor: log.action.includes('UPDATED') ? 'rgba(37, 99, 235, 0.12)' : 'rgba(16, 185, 129, 0.12)', 
                          color: log.action.includes('UPDATED') ? 'var(--primary)' : 'var(--success)',
                          border: `1px solid ${log.action.includes('UPDATED') ? 'rgba(37, 99, 235, 0.25)' : 'rgba(16, 185, 129, 0.25)'}`
                        }}>
                          {log.action}
                        </span>
                      </td>
                      <td className="mono-text" style={{ fontSize: '0.6875rem' }}>
                        {log.actorEmail}
                      </td>
                      <td style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                        {log.metadata?.updatedFields ? (
                          <span>
                            {log.metadata.updatedFields.monthlyQuotaUsd !== undefined && (
                              <span>Quota: <strong>${Number(log.metadata.updatedFields.monthlyQuotaUsd).toLocaleString()}</strong> </span>
                            )}
                            {log.metadata.updatedFields.isolationZone !== undefined && (
                              <span>Zone: <strong>{log.metadata.updatedFields.isolationZone}</strong></span>
                            )}
                          </span>
                        ) : log.metadata?.initialPlan ? (
                          <span>Auto-provisioned Enclave (Plan: {log.metadata.initialPlan}, DB: {log.metadata.databaseName})</span>
                        ) : (
                          JSON.stringify(log.metadata)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ padding: '1rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)' }}>
              No audit records currently found in this tenant database.
            </div>
          )}
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 0.25rem 0' }}>
          Multi-Tenant Network Directory
        </h2>
        <DemoDisclaimer message="SIMULATED DIRECTORY POOL: The directory below displays multi-tenant network simulations across the cluster. Active database mutations and quota controls execute against your live mounted enclave above." />
      </div>

      {/* Main Table Card */}
      <div className="card" style={{ padding: 0 }}>
        {/* Toolbar */}
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={16} className="table-search-icon" />
            <input 
              type="text" 
              placeholder="Search by tenant name, ID, code, or email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-group">
            <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Status:</label>
            <select 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value as any)}
              style={{ padding: '0.4rem 0.75rem' }}
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Provisioning">Provisioning</option>
              <option value="Suspended">Suspended</option>
            </select>

            <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>Plan:</label>
            <select 
              value={planFilter} 
              onChange={(e) => setPlanFilter(e.target.value as any)}
              style={{ padding: '0.4rem 0.75rem' }}
            >
              <option value="All">All Plans</option>
              <option value="Enterprise">Enterprise</option>
              <option value="Growth">Growth</option>
              <option value="Starter">Starter</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="table-container" style={{ border: 'none' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Tenant Name & ID</th>
                <th>Status</th>
                <th>Plan & Enclave</th>
                <th>Usage & Quota</th>
                <th>ZK Proofs</th>
                <th>Created Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    No tenants found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredTenants.map((tenant) => (
                  <tr key={tenant.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{tenant.name}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '2px' }}>
                        <span className="mono-text" style={{ fontSize: '0.6875rem' }}>{tenant.id}</span>
                        <span style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>•</span>
                        <span style={{ fontSize: '0.6875rem', fontWeight: 600, color: 'var(--primary)' }}>{tenant.code}</span>
                      </div>
                    </td>
                    <td>
                      <Badge status={tenant.status} />
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.8125rem' }}>{tenant.plan}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                        <Lock size={11} color="var(--primary)" />
                        <span>{tenant.isolationZone}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', width: '130px', marginBottom: '3px' }}>
                        <span className="mono-text">${tenant.monthlySpend.toLocaleString()}</span>
                        <span style={{ color: 'var(--text-muted)' }}>{tenant.quotaUsedPercent}%</span>
                      </div>
                      <div style={{ width: '130px', height: '5px', backgroundColor: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                        <div 
                          style={{ 
                            width: `${tenant.quotaUsedPercent}%`, 
                            height: '100%', 
                            backgroundColor: tenant.quotaUsedPercent > 90 ? 'var(--danger)' : 'var(--primary)' 
                          }} 
                        />
                      </div>
                    </td>
                    <td>
                      <span className="mono-text" style={{ fontWeight: 600 }}>
                        {tenant.zkProofCount.toLocaleString()}
                      </span>
                    </td>
                    <td className="mono-text" style={{ fontSize: '0.75rem' }}>
                      {tenant.createdAt}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                          onClick={() => setSelectedTenantDetails(tenant)}
                        >
                          Enclave Info
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ 
                            padding: '0.25rem 0.5rem', 
                            fontSize: '0.75rem',
                            color: tenant.status === 'Active' ? 'var(--danger)' : 'var(--success)'
                          }}
                          onClick={() => {
                            onToggleStatus(tenant.id);
                            onShowToast(`Status updated for ${tenant.name}`);
                          }}
                        >
                          {tenant.status === 'Active' ? 'Suspend' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Info */}
        <div className="pagination-bar">
          <div>
            Showing <strong>{filteredTenants.length}</strong> of <strong>{tenants.length}</strong> total tenants
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Each tenant operates within an isolated cryptographic boundary
          </div>
        </div>
      </div>

      {/* Add Tenant Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Provision New Enterprise Tenant"
        footer={
          <>
            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              form="add-tenant-form" 
              className="btn btn-primary"
            >
              Provision Enclave & Add
            </button>
          </>
        }
      >
        <form id="add-tenant-form" onSubmit={handleCreateTenant} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="form-group">
            <label>Legal Entity / Tenant Name *</label>
            <input 
              type="text" 
              placeholder="e.g. Acme Financial Technologies"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            {formErrors.name && <span style={{ color: 'var(--danger)', fontSize: '0.75rem' }}>{formErrors.name}</span>}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Tenant Identifier Code *</label>
              <input 
                type="text" 
                placeholder="e.g. ACME-FIN"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                style={{ textTransform: 'uppercase' }}
              />
              {formErrors.code && <span style={{ color: 'var(--danger)', fontSize: '0.75rem' }}>{formErrors.code}</span>}
            </div>

            <div className="form-group">
              <label>Billing Plan</label>
              <select 
                value={formData.plan}
                onChange={(e) => setFormData({ ...formData, plan: e.target.value as BillingPlan })}
              >
                <option value="Enterprise">Enterprise ($40k+/mo)</option>
                <option value="Growth">Growth ($12k+/mo)</option>
                <option value="Starter">Starter ($2k+/mo)</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Cryptographic Isolation Zone</label>
            <select 
              value={formData.isolationZone}
              onChange={(e) => setFormData({ ...formData, isolationZone: e.target.value as IsolationZone })}
            >
              <option value="Dedicated Enclave">Dedicated Hardware Enclave (Intel SGX / AWS Nitro)</option>
              <option value="Zero-Knowledge Vault">Zero-Knowledge Vault (BLS12-381 SNARK)</option>
              <option value="Standard Virtual VPC">Standard Virtual VPC (Multi-Tenant Ring)</option>
            </select>
            <span className="form-hint">Zero-knowledge proofs isolate ledger balance operations across all tenants.</span>
          </div>

          <div className="form-group">
            <label>Security & Compliance Contact Email *</label>
            <input 
              type="email" 
              placeholder="security-ops@acmefin.com"
              value={formData.contactEmail}
              onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
            />
            {formErrors.contactEmail && <span style={{ color: 'var(--danger)', fontSize: '0.75rem' }}>{formErrors.contactEmail}</span>}
          </div>

          <div style={{
            padding: '0.75rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-alt)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.75rem',
            color: 'var(--text-secondary)'
          }}>
            <strong>Frontend Simulation Notice:</strong> Submitting will instantly add this tenant to your active session state and simulate cryptographic enclave provisioning.
          </div>
        </form>
      </Modal>

      {/* Tenant Enclave Detail Modal */}
      {selectedTenantDetails && (
        <Modal
          isOpen={!!selectedTenantDetails}
          onClose={() => setSelectedTenantDetails(null)}
          title={`Enclave Details: ${selectedTenantDetails.name}`}
          footer={
            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={() => setSelectedTenantDetails(null)}
            >
              Close
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Tenant ID</div>
                <div className="mono-text" style={{ fontWeight: 600, color: 'var(--text-main)', marginTop: '2px' }}>
                  {selectedTenantDetails.id}
                </div>
              </div>
              <div style={{ padding: '0.75rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Current Status</div>
                <div style={{ marginTop: '2px' }}>
                  <Badge status={selectedTenantDetails.status} />
                </div>
              </div>
            </div>

            <div style={{ padding: '0.75rem', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
              <div style={{ fontSize: '0.8125rem', fontWeight: 600, marginBottom: '0.5rem' }}>Cryptographic Isolation Parameters</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Isolation Enclave:</span>
                  <span style={{ fontWeight: 600 }}>{selectedTenantDetails.isolationZone}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>ZK Proofs Validated:</span>
                  <span className="mono-text">{selectedTenantDetails.zkProofCount.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>API Requests Cycle:</span>
                  <span className="mono-text">{selectedTenantDetails.apiRequests.toLocaleString()}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Compliance Contact:</span>
                  <span className="mono-text">{selectedTenantDetails.contactEmail}</span>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Enclave Quota & Cryptographic Zone Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Active Enclave Quota & Cryptographic Zone"
        footer={
          <>
            <button 
              type="button" 
              className="btn btn-secondary" 
              onClick={() => setIsEditModalOpen(false)}
              disabled={isSavingEnclave}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              form="edit-enclave-form" 
              className="btn btn-primary"
              disabled={isSavingEnclave}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              {isSavingEnclave ? (
                <>
                  <RefreshCw size={14} className="spin" />
                  <span>Saving to Database...</span>
                </>
              ) : (
                <>
                  <Check size={14} />
                  <span>Commit Enclave Updates</span>
                </>
              )}
            </button>
          </>
        }
      >
        <form id="edit-enclave-form" onSubmit={handleSaveEnclaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', backgroundColor: 'var(--bg-surface-alt)', border: '1px solid var(--border-subtle)', fontSize: '0.8125rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.2rem' }}>
              <Database size={14} color="#10b981" />
              <span>Target Database: {enclaveContext?.databaseName || 'ledgerguard_tenant'}</span>
            </div>
            <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
              Updates are audited and executed live via <code>PATCH /api/v1/tenant/profile</code> against your isolated MongoDB collection.
            </div>
          </div>

          <div className="form-group">
            <label style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Monthly Ledger Quota (USD) *</span>
              <span className="mono-text" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                ${Number(editQuota || 0).toLocaleString()} USD
              </span>
            </label>
            <input 
              type="number" 
              min="0"
              step="5000"
              placeholder="e.g. 250000"
              value={editQuota}
              onChange={(e) => setEditQuota(Number(e.target.value))}
              required
            />
            {/* Quick Presets */}
            <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
              {[100000, 250000, 500000, 1000000, 2500000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ 
                    padding: '0.2rem 0.5rem', 
                    fontSize: '0.6875rem',
                    backgroundColor: editQuota === preset ? 'rgba(37, 99, 235, 0.15)' : undefined,
                    borderColor: editQuota === preset ? 'var(--primary)' : undefined,
                    color: editQuota === preset ? 'var(--primary)' : undefined,
                  }}
                  onClick={() => setEditQuota(preset)}
                >
                  ${(preset / 1000).toFixed(0)}k
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Cryptographic Isolation Zone *</label>
            <input 
              type="text" 
              placeholder="e.g. Dedicated Hardware Enclave (AWS Nitro / SGX)"
              value={editZone}
              onChange={(e) => setEditZone(e.target.value)}
              required
            />
            {/* Zone Presets */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginTop: '0.5rem' }}>
              {[
                'Dedicated Hardware Enclave (AWS Nitro / SGX)',
                'Zero-Knowledge Vault (BLS12-381 SNARK)',
                'Standard Virtual VPC (Multi-Tenant Ring)',
                `enclave-${enclaveContext?.profile?.tenantId || 'tenant'}`
              ].map((zonePreset) => (
                <button
                  key={zonePreset}
                  type="button"
                  style={{ 
                    textAlign: 'left',
                    padding: '0.35rem 0.6rem',
                    fontSize: '0.71875rem',
                    borderRadius: '4px',
                    border: '1px solid var(--border-subtle)',
                    backgroundColor: editZone === zonePreset ? 'rgba(37, 99, 235, 0.1)' : 'var(--bg-surface-alt)',
                    color: editZone === zonePreset ? 'var(--primary)' : 'var(--text-secondary)',
                    cursor: 'pointer'
                  }}
                  onClick={() => setEditZone(zonePreset)}
                >
                  {zonePreset}
                </button>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
