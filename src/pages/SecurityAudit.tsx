import React, { useState, useEffect, useCallback } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  Lock, 
  Key, 
  Search, 
  RefreshCw, 
  AlertTriangle, 
  CheckCircle2, 
  Layers, 
  Activity,
  Database,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Bug
} from 'lucide-react';
import { 
  SecuritySeverity, 
  SecurityOverviewResponse, 
  ChainVerificationResult 
} from '../types';
import { SECURITY_STATUS_DATA, AUDIT_LOG_ENTRIES } from '../data/demoData';
import { Badge } from '../components/Badge';
import { DemoDisclaimer } from '../components/DemoDisclaimer';
import { 
  fetchSecurityOverview, 
  verifyLedgerChain, 
  simulateLedgerTamper, 
  restoreLedgerTamper 
} from '../services/api';

interface SecurityAuditProps {
  onShowToast: (msg: string) => void;
}

export const SecurityAudit: React.FC<SecurityAuditProps> = ({ onShowToast }) => {
  // Live cryptographic engine state
  const [overview, setOverview] = useState<SecurityOverviewResponse | null>(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);
  const [isLiveConnected, setIsLiveConnected] = useState(false);

  const [verificationResult, setVerificationResult] = useState<ChainVerificationResult | null>(null);
  const [isVerifyingChain, setIsVerifyingChain] = useState(false);
  const [isSimulatingTamper, setIsSimulatingTamper] = useState(false);
  const [isRestoringTamper, setIsRestoringTamper] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'warning' | 'error';
    title: string;
    details: string;
  } | null>(null);

  // Key & hash display helpers
  const [showFullChainHash, setShowFullChainHash] = useState(false);
  const [showPublicKeyPem, setShowPublicKeyPem] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Filters & simulated scan state
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'All' | SecuritySeverity>('All');
  const [actionFilter, setActionFilter] = useState<string>('All');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState<string | null>(null);

  const loadSecurityOverview = useCallback(async () => {
    setIsLoadingOverview(true);
    try {
      const data = await fetchSecurityOverview();
      setOverview(data);
      setIsLiveConnected(true);
    } catch {
      setIsLiveConnected(false);
    } finally {
      setIsLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    loadSecurityOverview();
  }, [loadSecurityOverview]);

  const handleCopy = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(label);
    onShowToast(`${label} copied to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleVerifyHashChain = async () => {
    setIsVerifyingChain(true);
    try {
      const result = await verifyLedgerChain();
      setVerificationResult(result);
      await loadSecurityOverview();

      if (result.valid) {
        setActionMessage({
          type: 'success',
          title: result.verifiedCount === 0
            ? 'Hash Chain Initialized (Genesis State)'
            : `Cryptographic Chain Verified (${result.verifiedCount} Signed Entries)`,
          details: result.verifiedCount === 0
            ? 'No signed Week-4 transactions committed yet in this enclave. Submit or seed transactions in Billing Ledger to generate RSA-2048 signatures.'
            : `All ${result.verifiedCount} committed transaction(s) passed SHA-256 hash-chain linkage and RSA-2048 signature verification.`,
        });
        onShowToast(`Chain verification passed (${result.verifiedCount} verified)`);
      } else {
        setActionMessage({
          type: 'error',
          title: `Tampering Detected (${result.brokenAt?.reason || 'INTEGRITY_FAILED'})`,
          details: `Broken at transaction ${result.brokenAt?.transactionId} (Sequence #${result.brokenAt?.sequenceNumber}). Click "Restore Integrity" to revert simulated DB tampering.`,
        });
        onShowToast(`ALERT: Chain broken at ${result.brokenAt?.transactionId}!`);
      }
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        title: 'Verification Request Failed',
        details: err?.message || 'Unable to verify cryptographic ledger chain',
      });
      onShowToast(`Verification error: ${err?.message || 'Error'}`);
    } finally {
      setIsVerifyingChain(false);
    }
  };

  const handleSimulateTamper = async () => {
    setIsSimulatingTamper(true);
    try {
      const tamper = await simulateLedgerTamper();
      const verify = await verifyLedgerChain();
      setVerificationResult(verify);
      await loadSecurityOverview();

      setActionMessage({
        type: 'warning',
        title: `Simulated DB Tamper Injected on ${tamper.transactionId}`,
        details: `Direct database amount mutated from $${tamper.originalAmountUsd.toLocaleString()} to $${tamper.tamperedAmountUsd.toLocaleString()} without re-signing. Verification detected ${verify.brokenAt?.reason || 'HASH_MISMATCH'}.`,
      });
      onShowToast(`Tamper simulated on ${tamper.transactionId} — verification flagged mismatch!`);
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        title: 'Cannot Simulate Tamper',
        details: err?.message || 'Commit at least one signed transaction in Billing Ledger first.',
      });
      onShowToast(err?.message || 'Tamper simulation failed');
    } finally {
      setIsSimulatingTamper(false);
    }
  };

  const handleRestoreIntegrity = async () => {
    setIsRestoringTamper(true);
    try {
      const restored = await restoreLedgerTamper();
      const verify = await verifyLedgerChain();
      setVerificationResult(verify);
      await loadSecurityOverview();

      setActionMessage({
        type: 'success',
        title: `Integrity Restored (${restored.restoredCount} Record Restored)`,
        details: `Original transaction amount restored and hash chain re-verified (${verify.verifiedCount} entries intact).`,
      });
      onShowToast('Tampered transaction restored and hash chain verified intact!');
    } catch (err: any) {
      setActionMessage({
        type: 'error',
        title: 'Restore Integrity Unavailable',
        details: err?.message || 'No active simulated tampering found to restore.',
      });
      onShowToast(err?.message || 'Nothing to restore');
    } finally {
      setIsRestoringTamper(false);
    }
  };

  const handleRunIntegrityScan = () => {
    setIsScanning(true);
    setScanStep('Inspecting hardware memory partitions (Intel SGX / Nitro)...');
    
    setTimeout(() => {
      setScanStep('Validating Zero-Knowledge constraint satisfaction & circuits...');
    }, 900);

    setTimeout(() => {
      setScanStep('Auditing multi-tenant RSA-2048 & Ed25519 digital signatures...');
    }, 1800);

    setTimeout(() => {
      setIsScanning(false);
      setScanStep(null);
      onShowToast('Simulated Integrity Scan: 14/14 tenant enclaves verified 100% isolated!');
    }, 2700);
  };

  // Filter live audit logs when connected
  const liveAuditLogs = overview?.recentAuditLogs || [];
  const filteredLiveAuditLogs = liveAuditLogs.filter((log) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      !query ||
      log.action.toLowerCase().includes(query) ||
      log.actorEmail.toLowerCase().includes(query) ||
      log.tenantId.toLowerCase().includes(query) ||
      JSON.stringify(log.metadata || {}).toLowerCase().includes(query);

    const matchesAction = actionFilter === 'All' || log.action === actionFilter;
    return matchesSearch && matchesAction;
  });

  const uniqueActions = Array.from(new Set(liveAuditLogs.map((l) => l.action)));

  const filteredDemoLogs = AUDIT_LOG_ENTRIES.filter((log) => {
    const matchesSearch = 
      log.eventType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.tenantName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.actor.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.verificationProofId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.details.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSeverity = severityFilter === 'All' || log.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const chainHash = overview?.chainHeadHash || 'GENESIS';
  const truncatedHash =
    chainHash.length > 24
      ? `${chainHash.slice(0, 14)}...${chainHash.slice(-10)}`
      : chainHash;

  const fingerprint = overview?.publicKeyFingerprint || '';
  const truncatedFingerprint =
    fingerprint.length > 24
      ? `${fingerprint.slice(0, 16)}...${fingerprint.slice(-12)}`
      : fingerprint;

  return (
    <div>
      {/* Header */}
      <div className="page-header">
        <div className="page-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h1>Security & Cryptographic Audit</h1>
            {isLiveConnected && overview ? (
              <span
                className="demo-pill-badge"
                style={{
                  backgroundColor: 'rgba(5, 150, 105, 0.1)',
                  borderColor: 'rgba(5, 150, 105, 0.3)',
                  color: 'var(--success)',
                }}
              >
                <span className="demo-pill-dot" style={{ backgroundColor: 'var(--success)' }} />
                LIVE RSA-2048 + SHA-256 • {overview.databaseName}
              </span>
            ) : (
              <span className="demo-pill-badge">
                <span className="demo-pill-dot" />
                {isLoadingOverview ? 'PROBING SECURITY ENGINE...' : 'SIMULATED PROTOCOL'}
              </span>
            )}
          </div>
          <p>Tamper-evident ledger hash-chain verification, RSA-2048 signatures, and tenant-isolated audit logs</p>
        </div>

        <div className="page-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          <button 
            type="button" 
            className="btn btn-secondary"
            onClick={handleRunIntegrityScan}
            disabled={isScanning}
          >
            <RefreshCw size={15} className={isScanning ? 'spin' : ''} />
            <span>{isScanning ? 'Scanning Enclaves...' : 'Simulated Enclave Scan'}</span>
          </button>
          <button 
            type="button" 
            className="btn btn-primary"
            onClick={handleVerifyHashChain}
            disabled={isVerifyingChain || !isLiveConnected}
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <ShieldCheck size={16} className={isVerifyingChain ? 'spin' : ''} />
            <span>{isVerifyingChain ? 'Verifying Chain...' : 'Verify Hash Chain'}</span>
          </button>
        </div>
      </div>

      {/* Live Cryptographic Hash-Chain & Tamper Verification Console */}
      {isLiveConnected && overview ? (
        <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Key size={19} color="var(--primary)" />
                  <span>Cryptographic Ledger Integrity Console</span>
                </h2>
                {verificationResult && (
                  verificationResult.valid ? (
                    <span
                      className="status-badge settled"
                      style={{ fontSize: '0.75rem' }}
                    >
                      <CheckCircle2 size={13} />
                      CHAIN VALID ({verificationResult.verifiedCount} verified)
                    </span>
                  ) : (
                    <span
                      className="status-badge failed"
                      style={{ fontSize: '0.75rem' }}
                    >
                      <ShieldAlert size={13} />
                      TAMPER DETECTED ({verificationResult.brokenAt?.reason})
                    </span>
                  )
                )}
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
                Every committed transaction is canonically hashed with SHA-256, linked to its predecessor, and signed with RSA-2048.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleVerifyHashChain}
                disabled={isVerifyingChain}
                style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <ShieldCheck size={14} color="var(--primary)" />
                <span>{isVerifyingChain ? 'Verifying...' : 'Verify Hash Chain'}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleSimulateTamper}
                disabled={isSimulatingTamper || overview.signedTransactionCount === 0}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: overview.signedTransactionCount === 0 ? 'var(--text-muted)' : 'var(--warning)',
                  borderColor: overview.signedTransactionCount === 0 ? undefined : 'rgba(245, 158, 11, 0.35)',
                }}
                title={
                  overview.signedTransactionCount === 0
                    ? 'Commit a transaction in Billing Ledger first'
                    : 'Mutate latest transaction amountUsd in MongoDB without updating signature'
                }
              >
                <Bug size={14} />
                <span>{isSimulatingTamper ? 'Injecting...' : 'Simulate DB Tamper'}</span>
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleRestoreIntegrity}
                disabled={isRestoringTamper}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: 'var(--success)',
                  borderColor: 'rgba(16, 185, 129, 0.35)',
                }}
              >
                <RotateCcw size={14} />
                <span>{isRestoringTamper ? 'Restoring...' : 'Restore Integrity'}</span>
              </button>
            </div>
          </div>

          {/* Empty enclave guidance */}
          {overview.signedTransactionCount === 0 && !actionMessage && (
            <div style={{
              marginBottom: '1.25rem',
              padding: '0.875rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-alt)',
              border: '1px solid var(--border-subtle)',
              fontSize: '0.8125rem',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem'
            }}>
              <Database size={16} color="var(--primary)" />
              <span>
                This isolated enclave (<strong>{overview.databaseName}</strong>) is currently at <code>GENESIS</code> with 0 signed transactions. Commit or seed a batch in <strong>Billing Ledger</strong> to build your RSA-2048 hash chain and test tamper detection.
              </span>
            </div>
          )}

          {/* Action / Verification Result Banner */}
          {actionMessage && (
            <div
              style={{
                marginBottom: '1.25rem',
                padding: '0.9rem 1rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor:
                  actionMessage.type === 'success'
                    ? 'rgba(16, 185, 129, 0.08)'
                    : actionMessage.type === 'warning'
                    ? 'rgba(245, 158, 11, 0.1)'
                    : 'rgba(239, 68, 68, 0.08)',
                border: `1px solid ${
                  actionMessage.type === 'success'
                    ? 'rgba(16, 185, 129, 0.3)'
                    : actionMessage.type === 'warning'
                    ? 'rgba(245, 158, 11, 0.35)'
                    : 'rgba(239, 68, 68, 0.3)'
                }`,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem' }}>
                {actionMessage.type === 'success' ? (
                  <CheckCircle2 size={18} color="var(--success)" style={{ marginTop: '2px', flexShrink: 0 }} />
                ) : actionMessage.type === 'warning' ? (
                  <AlertTriangle size={18} color="var(--warning)" style={{ marginTop: '2px', flexShrink: 0 }} />
                ) : (
                  <ShieldAlert size={18} color="var(--danger)" style={{ marginTop: '2px', flexShrink: 0 }} />
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--text-main)' }}>
                    {actionMessage.title}
                  </div>
                  <div style={{ fontSize: '0.78125rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {actionMessage.details}
                  </div>
                  {verificationResult && !verificationResult.valid && verificationResult.brokenAt && (
                    <div
                      className="mono-text"
                      style={{
                        marginTop: '0.5rem',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '4px',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        color: 'var(--danger)',
                        fontSize: '0.75rem',
                        display: 'inline-flex',
                        gap: '0.75rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>brokenAt.transactionId: <strong>{verificationResult.brokenAt.transactionId}</strong></span>
                      <span>sequenceNumber: <strong>#{verificationResult.brokenAt.sequenceNumber}</strong></span>
                      <span>reason: <strong>{verificationResult.brokenAt.reason}</strong></span>
                    </div>
                  )}
                </div>
              </div>

              {verificationResult && !verificationResult.valid && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleRestoreIntegrity}
                  disabled={isRestoringTamper}
                  style={{ flexShrink: 0 }}
                >
                  <RotateCcw size={13} />
                  <span>Restore Integrity</span>
                </button>
              )}
            </div>
          )}

          {/* Live Cryptographic Metadata Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>Active Cipher Suite</div>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: 'var(--text-main)' }}>{overview.cipherSuite}</div>
              <div className="mono-text" style={{ fontSize: '0.6875rem', color: '#10b981', marginTop: '4px' }}>
                DB: {overview.databaseName}
              </div>
            </div>

            <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>Signed Ledger Entries</div>
              <div className="mono-text" style={{ fontSize: '1.125rem', fontWeight: 700, color: 'var(--primary)' }}>
                {overview.signedTransactionCount.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                {verificationResult
                  ? `Verified: ${verificationResult.verifiedCount} / ${verificationResult.totalCount}`
                  : 'Click "Verify Hash Chain" to audit'}
              </div>
            </div>

            <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                <span>Chain Head Hash (SHA-256)</span>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <button
                    type="button"
                    onClick={() => handleCopy(chainHash, 'Chain Head Hash')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
                    title="Copy full hash"
                  >
                    {copiedField === 'Chain Head Hash' ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
                  </button>
                  {chainHash !== 'GENESIS' && (
                    <button
                      type="button"
                      onClick={() => setShowFullChainHash(!showFullChainHash)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary)', fontSize: '0.6875rem', fontWeight: 600 }}
                    >
                      {showFullChainHash ? 'Collapse' : 'Full'}
                    </button>
                  )}
                </div>
              </div>
              <div
                className="mono-text"
                style={{
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  color: 'var(--text-main)',
                  wordBreak: 'break-all',
                }}
              >
                {showFullChainHash ? chainHash : truncatedHash}
              </div>
            </div>

            <div style={{ padding: '0.875rem 1rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
                <span>RSA-2048 Key Fingerprint</span>
                <button
                  type="button"
                  onClick={() => handleCopy(fingerprint, 'Public Key Fingerprint')}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px' }}
                  title="Copy full fingerprint"
                >
                  {copiedField === 'Public Key Fingerprint' ? <Check size={13} color="var(--success)" /> : <Copy size={13} />}
                </button>
              </div>
              <div className="mono-text" style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-main)' }}>
                {truncatedFingerprint}
              </div>
              <button
                type="button"
                onClick={() => setShowPublicKeyPem(!showPublicKeyPem)}
                style={{
                  marginTop: '4px',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  color: 'var(--primary)',
                  fontSize: '0.6875rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.2rem',
                }}
              >
                {showPublicKeyPem ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                <span>{showPublicKeyPem ? 'Hide RSA Public Key PEM' : 'View RSA Public Key PEM'}</span>
              </button>
            </div>
          </div>

          {/* Expandable RSA Public Key PEM */}
          {showPublicKeyPem && (
            <div style={{ marginTop: '1rem', padding: '0.875rem', backgroundColor: 'var(--bg-surface-alt)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  SPKI RSA-2048 Verification Public Key (PEM)
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.6875rem' }}
                  onClick={() => handleCopy(overview.publicKeyPem, 'RSA Public Key PEM')}
                >
                  {copiedField === 'RSA Public Key PEM' ? <Check size={12} /> : <Copy size={12} />}
                  <span>Copy PEM</span>
                </button>
              </div>
              <pre
                className="mono-text"
                style={{
                  margin: 0,
                  maxHeight: '150px',
                  overflowY: 'auto',
                  fontSize: '0.71875rem',
                  lineHeight: 1.45,
                  color: 'var(--text-secondary)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {overview.publicKeyPem}
              </pre>
            </div>
          )}
        </div>
      ) : (
        <DemoDisclaimer message="SECURITY PROTOCOL DISCLAIMER: Live security engine unavailable or offline. Showing simulated enclave metrics below." />
      )}

      {/* Simulated Scan Notification Banner if running */}
      {isScanning && (
        <div style={{
          backgroundColor: 'rgba(37, 99, 235, 0.08)',
          border: '1px solid rgba(37, 99, 235, 0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '0.875rem 1.25rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          animation: 'modalIn 200ms ease-out'
        }}>
          <Activity size={18} color="var(--primary)" className="status-dot-pulse" />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--primary)' }}>
              Executing Simulated Multi-Tenant Enclave Check
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              {scanStep}
            </div>
          </div>
        </div>
      )}

      {/* 4 Security Architecture Cards */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-label">Tenant Isolation Status</span>
            <div className="metric-icon-wrap" style={{ backgroundColor: '#ecfdf5', color: '#059669' }}>
              <Lock size={18} />
            </div>
          </div>
          <div className="metric-value" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>{SECURITY_STATUS_DATA.tenantIsolation.status}</span>
            <Badge status="Active">{isLiveConnected ? 'DB-ISOLATED' : '100% SGX'}</Badge>
          </div>
          <div className="metric-footer">
            <span className="trend-badge positive">0 violations</span>
            <span>{isLiveConnected && overview ? overview.databaseName : `across ${SECURITY_STATUS_DATA.tenantIsolation.activeEnclaves} active enclaves`}</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-label">Authentication Engine</span>
            <div className="metric-icon-wrap" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
              <ShieldCheck size={18} />
            </div>
          </div>
          <div className="metric-value">
            {SECURITY_STATUS_DATA.authentication.status}
          </div>
          <div className="metric-footer">
            <span className="trend-badge positive">{SECURITY_STATUS_DATA.authentication.tokenVerificationSuccessRate}%</span>
            <span>JWT claim-enforced gateway</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-label">Signature Verification</span>
            <div className="metric-icon-wrap" style={{ backgroundColor: '#f5f3ff', color: '#7c3aed' }}>
              <Key size={18} />
            </div>
          </div>
          <div className="metric-value">
            {verificationResult
              ? verificationResult.valid
                ? 'Valid'
                : 'Broken'
              : SECURITY_STATUS_DATA.signatureVerification.status}
          </div>
          <div className="metric-footer">
            <span className="trend-badge neutral">
              {isLiveConnected ? 'RSA-SHA256' : SECURITY_STATUS_DATA.signatureVerification.cryptoAlgorithm}
            </span>
            <span>
              {isLiveConnected && overview
                ? `(${overview.signedTransactionCount} signed entries)`
                : `(${SECURITY_STATUS_DATA.signatureVerification.validatedCount.toLocaleString()} checked)`}
            </span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-card-top">
            <span className="metric-label">ZK Proof Engine</span>
            <div className="metric-icon-wrap" style={{ backgroundColor: '#f0f9ff', color: '#0284c7' }}>
              <Layers size={18} />
            </div>
          </div>
          <div className="metric-value">
            {SECURITY_STATUS_DATA.zkEngine.status}
          </div>
          <div className="metric-footer">
            <span className="trend-badge positive">{SECURITY_STATUS_DATA.zkEngine.proofGenerationAvgMs}ms</span>
            <span>average latency ({SECURITY_STATUS_DATA.zkEngine.circuitVersion})</span>
          </div>
        </div>
      </div>

      {/* Audit Log Entries Table Card */}
      <div className="card" style={{ padding: 0, marginBottom: '1.5rem' }}>
        <div className="table-toolbar">
          <div className="table-search">
            <Search size={16} className="table-search-icon" />
            <input 
              type="text" 
              placeholder={isLiveConnected ? 'Search live TenantAuditLog actions, actor email, or metadata...' : 'Search audit events, tenant name, actor, or proof ID...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="filter-group">
            {isLiveConnected ? (
              <>
                <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Action:</label>
                <select
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  style={{ padding: '0.4rem 0.75rem' }}
                >
                  <option value="All">All Audit Actions</option>
                  {uniqueActions.map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <label style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>Severity:</label>
                <select 
                  value={severityFilter} 
                  onChange={(e) => setSeverityFilter(e.target.value as any)}
                  style={{ padding: '0.4rem 0.75rem' }}
                >
                  <option value="All">All Severities</option>
                  <option value="Normal">Normal</option>
                  <option value="Warning">Warning</option>
                  <option value="Critical">Critical</option>
                </select>
              </>
            )}
          </div>
        </div>

        <div className="table-container" style={{ border: 'none' }}>
          {isLiveConnected ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Audit Action</th>
                  <th>Tenant Enclave</th>
                  <th>Actor Email</th>
                  <th>Event Metadata</th>
                </tr>
              </thead>
              <tbody>
                {filteredLiveAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      No live audit log entries found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredLiveAuditLogs.map((log, idx) => {
                    const isTamperAlert = log.action === 'LEDGER_TAMPER_DETECTED';
                    const isWarning = log.action === 'TAMPER_SIMULATION_INJECTED';
                    return (
                      <tr key={log._id || idx}>
                        <td className="mono-text" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td>
                          <Badge
                            status={
                              isTamperAlert
                                ? 'Critical'
                                : isWarning
                                ? 'Warning'
                                : 'Settled'
                            }
                          >
                            {log.action}
                          </Badge>
                        </td>
                        <td className="mono-text" style={{ fontSize: '0.75rem' }}>
                          {log.tenantId}
                        </td>
                        <td className="mono-text" style={{ fontSize: '0.75rem' }}>
                          {log.actorEmail}
                        </td>
                        <td className="mono-text" style={{ fontSize: '0.71875rem', color: 'var(--text-secondary)', maxWidth: '380px', wordBreak: 'break-word' }}>
                          {JSON.stringify(log.metadata || {})}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp (UTC)</th>
                  <th>Event Type</th>
                  <th>Tenant Involved</th>
                  <th>Actor / Service</th>
                  <th>Severity</th>
                  <th>Verification Proof ID</th>
                  <th>Audit Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredDemoLogs.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      No audit records match the selected criteria.
                    </td>
                  </tr>
                ) : (
                  filteredDemoLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono-text" style={{ fontSize: '0.75rem', whiteSpace: 'nowrap' }}>
                        {log.timestamp}
                      </td>
                      <td>
                        <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.8125rem' }}>
                          {log.eventType}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.8125rem' }}>{log.tenantName}</div>
                        <div className="mono-text" style={{ fontSize: '0.6875rem' }}>{log.tenantId}</div>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                          {log.actor}
                        </span>
                      </td>
                      <td>
                        <Badge status={log.severity} />
                      </td>
                      <td>
                        <span className="hash-snippet">
                          {log.verificationProofId}
                        </span>
                      </td>
                      <td style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', maxWidth: '300px' }}>
                        {log.details}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="pagination-bar">
          <div>
            Showing <strong>{isLiveConnected ? filteredLiveAuditLogs.length : filteredDemoLogs.length}</strong> of{' '}
            <strong>{isLiveConnected ? liveAuditLogs.length : AUDIT_LOG_ENTRIES.length}</strong>{' '}
            {isLiveConnected ? 'live TenantAuditLog entries' : 'simulated audit entries'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {isLiveConnected && overview
              ? `Persisted in isolated database ${overview.databaseName}`
              : 'Cryptographically sealed in Merkle state tree'}
          </div>
        </div>
      </div>

      {/* Security Event History & Threat Detection Timeline */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              <Activity size={18} color="var(--primary)" />
              <span>Security Event History & Threat Detection Timeline</span>
            </div>
            <div className="card-subtitle">
              Chronological log of multi-tenant cryptographic attestation checks
            </div>
          </div>
          <span className="demo-pill-badge">UI SIMULATION</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.5rem' }}>
          {[
            {
              time: '11:18:04 UTC',
              title: 'Automatic Ephemeral Key Rotation Complete',
              desc: 'Enclave master seed preserved; forward-secrecy session keys re-derived.',
              type: 'normal'
            },
            {
              time: '09:20:12 UTC',
              title: 'Cross-Tenant Latency Watchdog Triggered',
              desc: 'Synthetix Logistics AI enclave exceeded 250ms threshold. Quarantine verified non-breaching.',
              type: 'warning'
            },
            {
              time: '07:12:50 UTC',
              title: 'Hard Quota Enforcement Intercept',
              desc: 'Tenant Starlight Media Stream bandwidth overage triggered automatic state suspension.',
              type: 'critical'
            },
            {
              time: '00:00:01 UTC',
              title: 'Daily Merkle Root Consistency Verified',
              desc: 'Zero discrepancies across all 14 tenant state balances against zero-knowledge proofs.',
              type: 'normal'
            }
          ].map((item, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
              <div style={{
                width: 28,
                height: 28,
                borderRadius: '50%',
                backgroundColor: item.type === 'critical' ? '#fee2e2' : item.type === 'warning' ? '#fef3c7' : '#dcfce7',
                color: item.type === 'critical' ? '#dc2626' : item.type === 'warning' ? '#d97706' : '#16a34a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: '2px'
              }}>
                {item.type === 'critical' ? <AlertTriangle size={15} /> : item.type === 'warning' ? <ShieldAlert size={15} /> : <CheckCircle2 size={15} />}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text-main)' }}>{item.title}</span>
                  <span className="mono-text" style={{ fontSize: '0.6875rem' }}>{item.time}</span>
                </div>
                <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
