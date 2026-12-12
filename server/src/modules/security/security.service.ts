import { TenantDatabaseResult } from '../../config/tenantDb';
import { AppError } from '../../middleware/errorHandler';
import {
  computeLedgerEntryHash,
  getLedgerKeyMetadata,
  verifyHashSignature,
} from '../../utils/cryptoLedger';

export interface ChainBreakInfo {
  transactionId: string;
  sequenceNumber: number;
  reason: 'PREV_HASH_MISMATCH' | 'HASH_MISMATCH' | 'SIGNATURE_INVALID';
}

export interface VerifyChainResult {
  valid: boolean;
  verifiedCount: number;
  legacySkippedCount: number;
  totalCount: number;
  chainHeadHash: string;
  publicKeyFingerprint: string;
  summary: string;
  brokenAt?: ChainBreakInfo;
}

export interface SecurityOverviewResult {
  databaseName: string;
  cipherSuite: string;
  publicKeyFingerprint: string;
  publicKeyPem: string;
  chainHeadHash: string;
  signedTransactionCount: number;
  recentAuditLogs: any[];
}

export interface TamperSimulationResult {
  transactionId: string;
  sequenceNumber: number;
  originalAmountUsd: number;
  tamperedAmountUsd: number;
}

export interface RestoreTamperResult {
  restoredCount: number;
  restoredTransactions: Array<{
    transactionId: string;
    restoredAmountUsd: number;
  }>;
}

// In-memory store preserving pre-tamper amountUsd keyed by `${tenantId}:${transactionId}`
const tamperedOriginals = new Map<string, number>();

/**
 * Walks all committed signed transactions in chronological chain order inside the
 * tenant's isolated database, validating prevHash linkage, SHA-256 content integrity,
 * and RSA-2048 signature authenticity.
 */
export const verifyTenantLedgerChain = async (
  tenantDb: TenantDatabaseResult,
  tenantId: string,
  actorEmail: string
): Promise<VerifyChainResult> => {
  const { publicKeyFingerprint } = getLedgerKeyMetadata();

  const transactions = await tenantDb.models.LedgerTransaction.find({
    tenantId,
    status: { $in: ['SETTLED', 'PENDING_ESCROW'] },
  })
    .sort({ sequenceNumber: 1, createdAt: 1 })
    .lean();

  let expectedPrevHash = 'GENESIS';
  let verifiedCount = 0;
  let legacySkippedCount = 0;
  let chainHeadHash = 'GENESIS';
  let brokenAt: ChainBreakInfo | undefined;

  for (const tx of transactions) {
    // Ignore legacy pre-Week-4 rows that do not carry a cryptographic entryHash
    if (!tx.entryHash) {
      legacySkippedCount += 1;
      continue;
    }

    const seq = typeof tx.sequenceNumber === 'number' ? tx.sequenceNumber : verifiedCount + 1;

    if (tx.prevHash !== expectedPrevHash) {
      brokenAt = {
        transactionId: tx.transactionId,
        sequenceNumber: seq,
        reason: 'PREV_HASH_MISMATCH',
      };
      break;
    }

    const recomputedHash = computeLedgerEntryHash({
      transactionId: tx.transactionId,
      idempotencyKey: tx.idempotencyKey,
      tenantId: tx.tenantId,
      type: tx.type,
      amountUsd: tx.amountUsd,
      feeUsd: tx.feeUsd,
      netAmountUsd: tx.netAmountUsd,
      counterparty: tx.counterparty,
      prevHash: tx.prevHash,
    });

    if (recomputedHash !== tx.entryHash) {
      brokenAt = {
        transactionId: tx.transactionId,
        sequenceNumber: seq,
        reason: 'HASH_MISMATCH',
      };
      break;
    }

    if (!verifyHashSignature(tx.entryHash, tx.rsaSignature)) {
      brokenAt = {
        transactionId: tx.transactionId,
        sequenceNumber: seq,
        reason: 'SIGNATURE_INVALID',
      };
      break;
    }

    verifiedCount += 1;
    expectedPrevHash = tx.entryHash;
    chainHeadHash = tx.entryHash;
  }

  const valid = !brokenAt;
  const summary = brokenAt
    ? `Tamper detected at sequence #${brokenAt.sequenceNumber} (${brokenAt.transactionId}): ${brokenAt.reason}`
    : verifiedCount === 0
    ? legacySkippedCount > 0
      ? `Chain initialized at GENESIS (0 signed entries; ${legacySkippedCount} legacy unsigned row(s) skipped)`
      : 'Chain initialized at GENESIS (0 signed transactions in enclave)'
    : `Verified ${verifiedCount} chained ${verifiedCount === 1 ? 'entry' : 'entries'} against RSA-2048 public key`;

  await tenantDb.models.TenantAuditLog.create({
    action: valid ? 'LEDGER_CHAIN_VERIFIED' : 'LEDGER_TAMPER_DETECTED',
    actorEmail,
    tenantId,
    metadata: {
      valid,
      verifiedCount,
      legacySkippedCount,
      totalCount: transactions.length,
      chainHeadHash,
      publicKeyFingerprint,
      summary,
      ...(brokenAt ? { brokenAt } : {}),
    },
    timestamp: new Date(),
  });

  return {
    valid,
    verifiedCount,
    legacySkippedCount,
    totalCount: transactions.length,
    chainHeadHash,
    publicKeyFingerprint,
    summary,
    ...(brokenAt ? { brokenAt } : {}),
  };
};

/**
 * Returns cryptographic configuration, active chain head hash, signed transaction count,
 * and recent security audit logs for the tenant's isolated database.
 */
export const getTenantSecurityOverview = async (
  tenantDb: TenantDatabaseResult,
  tenantId: string
): Promise<SecurityOverviewResult> => {
  const { publicKeyFingerprint, publicKeyPem } = getLedgerKeyMetadata();

  const signedFilter = {
    tenantId,
    status: { $in: ['SETTLED', 'PENDING_ESCROW'] },
    entryHash: { $exists: true, $ne: '' },
  };

  const [latestSignedTx, signedTransactionCount, recentAuditLogs] = await Promise.all([
    tenantDb.models.LedgerTransaction.findOne(signedFilter)
      .sort({ sequenceNumber: -1, createdAt: -1 })
      .lean(),
    tenantDb.models.LedgerTransaction.countDocuments(signedFilter),
    tenantDb.models.TenantAuditLog.find({ tenantId })
      .sort({ timestamp: -1 })
      .limit(15)
      .lean(),
  ]);

  return {
    databaseName: tenantDb.dbName,
    cipherSuite: 'SHA-256 Hash-Chain + RSA-2048',
    publicKeyFingerprint,
    publicKeyPem,
    chainHeadHash: latestSignedTx?.entryHash || 'GENESIS',
    signedTransactionCount,
    recentAuditLogs,
  };
};

/**
 * Simulates silent database tampering by mutating `amountUsd` (+$9,999.00) on the latest
 * signed transaction without updating its `entryHash` or `rsaSignature`.
 */
export const simulateTamperOnLatestTx = async (
  tenantDb: TenantDatabaseResult,
  tenantId: string,
  actorEmail: string
): Promise<TamperSimulationResult> => {
  const latestSignedTx = await tenantDb.models.LedgerTransaction.findOne({
    tenantId,
    status: { $in: ['SETTLED', 'PENDING_ESCROW'] },
    entryHash: { $exists: true, $ne: '' },
  })
    .sort({ sequenceNumber: -1, createdAt: -1 })
    .lean();

  if (!latestSignedTx) {
    throw new AppError(
      'No signed transactions available in this tenant database to simulate tampering',
      404,
      'NO_SIGNED_TRANSACTIONS'
    );
  }

  const key = `${tenantId}:${latestSignedTx.transactionId}`;
  if (!tamperedOriginals.has(key)) {
    tamperedOriginals.set(key, latestSignedTx.amountUsd);
  }

  const originalAmountUsd = tamperedOriginals.get(key)!;
  const tamperedAmountUsd = Number((latestSignedTx.amountUsd + 9999.0).toFixed(2));

  await tenantDb.models.LedgerTransaction.updateOne(
    { _id: latestSignedTx._id },
    { $set: { amountUsd: tamperedAmountUsd } }
  );

  await tenantDb.models.TenantAuditLog.create({
    action: 'TAMPER_SIMULATION_INJECTED',
    actorEmail,
    tenantId,
    metadata: {
      transactionId: latestSignedTx.transactionId,
      sequenceNumber: latestSignedTx.sequenceNumber,
      originalAmountUsd,
      tamperedAmountUsd,
    },
    timestamp: new Date(),
  });

  return {
    transactionId: latestSignedTx.transactionId,
    sequenceNumber: latestSignedTx.sequenceNumber,
    originalAmountUsd,
    tamperedAmountUsd,
  };
};

/**
 * Restores previously tampered transaction `amountUsd` values for the tenant so
 * cryptographic hash-chain verification passes again.
 */
export const restoreTamperedTx = async (
  tenantDb: TenantDatabaseResult,
  tenantId: string,
  actorEmail: string
): Promise<RestoreTamperResult> => {
  const prefix = `${tenantId}:`;
  const entriesToRestore: Array<{ key: string; transactionId: string; originalAmountUsd: number }> = [];

  for (const [key, originalAmountUsd] of tamperedOriginals.entries()) {
    if (key.startsWith(prefix)) {
      entriesToRestore.push({
        key,
        transactionId: key.slice(prefix.length),
        originalAmountUsd,
      });
    }
  }

  if (entriesToRestore.length === 0) {
    throw new AppError(
      'No active simulated tampering found to restore for this tenant',
      400,
      'NO_TAMPER_TO_RESTORE'
    );
  }

  const restoredTransactions: Array<{ transactionId: string; restoredAmountUsd: number }> = [];

  for (const entry of entriesToRestore) {
    await tenantDb.models.LedgerTransaction.updateOne(
      { tenantId, transactionId: entry.transactionId },
      { $set: { amountUsd: entry.originalAmountUsd } }
    );
    tamperedOriginals.delete(entry.key);
    restoredTransactions.push({
      transactionId: entry.transactionId,
      restoredAmountUsd: entry.originalAmountUsd,
    });
  }

  await tenantDb.models.TenantAuditLog.create({
    action: 'TAMPER_SIMULATION_RESTORED',
    actorEmail,
    tenantId,
    metadata: {
      restoredCount: restoredTransactions.length,
      restoredTransactions,
    },
    timestamp: new Date(),
  });

  return {
    restoredCount: restoredTransactions.length,
    restoredTransactions,
  };
};
