import React, { useState, useEffect, useCallback } from 'react';
import { 
  Activity, 
  RefreshCw, 
  ShieldCheck, 
  Database, 
  Lock, 
  Zap, 
  Server, 
  Layers, 
  Clock 
} from 'lucide-react';
import { GatewayHealthResponse, UserProfile } from '../types';
import { fetchGatewayHealth } from '../services/api';
import { Modal } from './Modal';

interface TelemetryModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId?: string;
  tenantName?: string;
  isolatedDbName?: string;
  isolationZone?: string;
  userProfile?: UserProfile;
}

export const TelemetryModal: React.FC<TelemetryModalProps> = ({
  isOpen,
  onClose,
  tenantId = 'tenant_acme',
  tenantName = 'Acme Financial Corp',
  isolatedDbName = 'ledgerguard_tenant_acme',
  isolationZone = 'Dedicated Enclave',
  userProfile,
}) => {
  const [health, setHealth] = useState<GatewayHealthResponse | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastProbed, setLastProbed] = useState<Date | null>(null);

  const runProbe = useCallback(async () => {
    setIsLoading(true);
    const result = await fetchGatewayHealth();
    setHealth(result.health);
    setLatencyMs(result.latencyMs);
    setLastProbed(new Date());
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (isOpen) {
      runProbe();
    }
  }, [isOpen, runProbe]);

  const isHealthy = health?.status === 'healthy';
  const isRedisActive = health?.capabilities?.distributedLock === 'redis';

  const getLatencyColor = (ms: number | null) => {
    if (ms === null) return 'var(--text-muted)';
    if (ms < 50) return 'var(--success)';
    if (ms < 150) return 'var(--info)';
    return 'var(--warning)';
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Live Gateway & Enclave Telemetry"
      maxWidth="680px"
      footer={
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Clock size={13} />
            <span>Last probed: {lastProbed ? lastProbed.toLocaleTimeString() : 'Pending'}</span>
          </div>
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={onClose}
          >
            Done
          </button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Top Probe Card */}
        <div style={{
          padding: '1.1rem 1.25rem',
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'var(--bg-surface-alt)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{
              width: '42px',
              height: '42px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: isHealthy ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
              border: `1px solid ${isHealthy ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <Server size={22} color={isHealthy ? 'var(--success)' : 'var(--warning)'} />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.9375rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  {health?.service || 'LedgerGuard API Gateway'}
                </span>
                <span 
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.15rem 0.55rem',
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    backgroundColor: isHealthy ? 'var(--success-bg)' : 'var(--warning-bg)',
                    color: isHealthy ? 'var(--success)' : 'var(--warning)',
                    border: `1px solid ${isHealthy ? 'var(--success-border)' : 'var(--warning-border)'}`
                  }}
                >
                  <span 
                    style={{ 
                      width: 6, 
                      height: 6, 
                      borderRadius: '50%', 
                      backgroundColor: isHealthy ? 'var(--success)' : 'var(--warning)' 
                    }} 
                  />
                  {health?.status || (isLoading ? 'Probing...' : 'Unknown')}
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                Endpoint: <span className="mono-text">/api/v1/health</span> (Port 5000 Express Gateway)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Round-Trip Ping</div>
              <div 
                style={{ 
                  fontSize: '1.25rem', 
                  fontWeight: 800, 
                  fontFamily: 'var(--font-mono)', 
                  color: getLatencyColor(latencyMs),
                  lineHeight: 1.2
                }}
              >
                {latencyMs !== null ? `${latencyMs} ms` : '—'}
              </div>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={runProbe}
              disabled={isLoading}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.45rem 0.75rem' }}
              title="Execute a fresh health probe"
            >
              <RefreshCw size={13} className={isLoading ? 'spin-animation' : ''} />
              <span>{isLoading ? 'Probing...' : 'Probe'}</span>
            </button>
          </div>
        </div>

        {/* Live Security & Engine Capabilities (4 Pillars) */}
        <div>
          <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.65rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Activity size={15} color="var(--primary)" />
            <span>Active Engine Capabilities & Security Guards</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.75rem' }}>
            {/* 1. JWT Authentication */}
            <div style={{
              padding: '0.875rem 1rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8125rem', fontWeight: 700 }}>
                  <ShieldCheck size={16} color="var(--primary)" />
                  <span>Authentication</span>
                </div>
                <span className="mono-text" style={{ 
                  fontSize: '0.6875rem', 
                  fontWeight: 700, 
                  padding: '0.15rem 0.45rem', 
                  borderRadius: '4px',
                  backgroundColor: 'var(--primary-light)',
                  color: 'var(--primary)'
                }}>
                  {health?.capabilities?.auth?.toUpperCase() || 'JWT-BEARER'}
                </span>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                HMAC SHA-256 claims verifying user identity, role clearance, and tenant ownership.
              </p>
            </div>

            {/* 2. Tenant DB Isolation */}
            <div style={{
              padding: '0.875rem 1rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8125rem', fontWeight: 700 }}>
                  <Database size={16} color="var(--success)" />
                  <span>Tenant DB Isolation</span>
                </div>
                <span className="mono-text" style={{ 
                  fontSize: '0.6875rem', 
                  fontWeight: 700, 
                  padding: '0.15rem 0.45rem', 
                  borderRadius: '4px',
                  backgroundColor: 'var(--success-bg)',
                  color: 'var(--success)'
                }}>
                  {health?.capabilities?.tenantIsolation?.toUpperCase() || 'CLAIM-ENFORCED'}
                </span>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                Dynamic Mongoose pool resolves isolated physical database without cross-tenant leakage.
              </p>
            </div>

            {/* 3. Distributed Lock Engine */}
            <div style={{
              padding: '0.875rem 1rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8125rem', fontWeight: 700 }}>
                  <Lock size={16} color={isRedisActive ? 'var(--success)' : 'var(--warning)'} />
                  <span>Distributed Lock</span>
                </div>
                <span className="mono-text" style={{ 
                  fontSize: '0.6875rem', 
                  fontWeight: 700, 
                  padding: '0.15rem 0.45rem', 
                  borderRadius: '4px',
                  backgroundColor: isRedisActive ? 'var(--success-bg)' : 'var(--warning-bg)',
                  color: isRedisActive ? 'var(--success)' : 'var(--warning)'
                }}>
                  {(health?.capabilities?.distributedLock || 'STANDALONE').toUpperCase()}
                </span>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                {isRedisActive 
                  ? 'Redis cluster distributed lock active with 10s TTL and atomic Lua release.'
                  : 'In-Memory fallback active. Concurrency is guarded locally without crashing gateway.'}
              </p>
            </div>

            {/* 4. Idempotent Ledger */}
            <div style={{
              padding: '0.875rem 1rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.35rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.8125rem', fontWeight: 700 }}>
                  <Zap size={16} color="var(--purple)" />
                  <span>Idempotent Ledger</span>
                </div>
                <span className="mono-text" style={{ 
                  fontSize: '0.6875rem', 
                  fontWeight: 700, 
                  padding: '0.15rem 0.45rem', 
                  borderRadius: '4px',
                  backgroundColor: 'var(--purple-bg)',
                  color: 'var(--purple)'
                }}>
                  {health?.capabilities?.idempotentLedger?.toUpperCase() || 'ENFORCED'}
                </span>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.35 }}>
                Enforces Idempotency-Key headers with SHA-256 request hashing to prevent double-charges.
              </p>
            </div>
          </div>
        </div>

        {/* Mounted Enclave Context Summary */}
        <div style={{
          padding: '1rem',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)'
        }}>
          <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Layers size={15} color="var(--primary)" />
            <span>Active Mounted Enclave Context</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem' }}>
            <div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Tenant Organization</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-main)', marginTop: '2px' }}>
                {tenantName}
              </div>
              <div className="mono-text" style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                {tenantId}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Mounted Isolated DB</div>
              <div className="mono-text" style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--success)', marginTop: '2px' }}>
                {isolatedDbName}
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                MongoDB Dynamic Enclave
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)' }}>Enclave Zone & Clearance</div>
              <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: 'var(--primary)', marginTop: '2px' }}>
                {isolationZone}
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-secondary)' }}>
                {userProfile?.securityClearance || 'Level 3 Clearance'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
