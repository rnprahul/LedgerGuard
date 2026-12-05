import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface LedgerEntryHashPayload {
  transactionId: string;
  idempotencyKey: string;
  tenantId: string;
  type: string;
  amountUsd: number;
  feeUsd: number;
  netAmountUsd: number;
  counterparty: string;
  prevHash: string;
}

interface CachedRsaKeypair {
  privateKeyPem: string;
  publicKeyPem: string;
  publicKeyFingerprint: string;
}

const KEYS_DIR = path.resolve(__dirname, '../../.keys');
const PRIVATE_KEY_PATH = path.join(KEYS_DIR, 'ledgerguard_rsa_private.pem');
const PUBLIC_KEY_PATH = path.join(KEYS_DIR, 'ledgerguard_rsa_public.pem');

let cachedKeypair: CachedRsaKeypair | null = null;

/**
 * Loads or generates and persists a 2048-bit RSA keypair inside `server/.keys/`.
 * Results are cached in memory for fast cryptographic signing and verification.
 */
const ensureRsaKeypair = (): CachedRsaKeypair => {
  if (cachedKeypair) {
    return cachedKeypair;
  }

  let privateKeyPem = '';
  let publicKeyPem = '';

  if (fs.existsSync(PRIVATE_KEY_PATH) && fs.existsSync(PUBLIC_KEY_PATH)) {
    try {
      privateKeyPem = fs.readFileSync(PRIVATE_KEY_PATH, 'utf8');
      publicKeyPem = fs.readFileSync(PUBLIC_KEY_PATH, 'utf8');
    } catch {
      privateKeyPem = '';
      publicKeyPem = '';
    }
  }

  if (!privateKeyPem || !publicKeyPem) {
    const generated = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: 'spki',
        format: 'pem',
      },
      privateKeyEncoding: {
        type: 'pkcs8',
        format: 'pem',
      },
    });

    privateKeyPem = generated.privateKey;
    publicKeyPem = generated.publicKey;

    try {
      fs.mkdirSync(KEYS_DIR, { recursive: true });
      fs.writeFileSync(PRIVATE_KEY_PATH, privateKeyPem, { encoding: 'utf8', mode: 0o600 });
      fs.writeFileSync(PUBLIC_KEY_PATH, publicKeyPem, { encoding: 'utf8' });
    } catch (err) {
      console.warn('[CryptoLedger] Could not persist RSA keypair to disk, keeping in memory:', err);
    }
  }

  const publicKeyFingerprint = crypto
    .createHash('sha256')
    .update(publicKeyPem)
    .digest('hex');

  cachedKeypair = {
    privateKeyPem,
    publicKeyPem,
    publicKeyFingerprint,
  };

  return cachedKeypair;
};

/**
 * Returns the active RSA-2048 public key PEM and its SHA-256 fingerprint.
 */
export const getLedgerKeyMetadata = (): {
  publicKeyPem: string;
  publicKeyFingerprint: string;
} => {
  const { publicKeyPem, publicKeyFingerprint } = ensureRsaKeypair();
  return { publicKeyPem, publicKeyFingerprint };
};

/**
 * Deterministically serializes objects with recursively sorted keys so hashes
 * remain invariant to JavaScript property insertion order.
 */
export const canonicalStringify = (obj: unknown): string => {
  if (obj === null || typeof obj !== 'object') {
    return JSON.stringify(obj);
  }

  if (obj instanceof Date) {
    return JSON.stringify(obj.toISOString());
  }

  if (Array.isArray(obj)) {
    const items = obj.map((item) => (item === undefined ? 'null' : canonicalStringify(item)));
    return `[${items.join(',')}]`;
  }

  const record = obj as Record<string, unknown>;
  const sortedKeys = Object.keys(record).sort();
  const pairs: string[] = [];

  for (const key of sortedKeys) {
    const val = record[key];
    if (val === undefined) continue;
    pairs.push(`${JSON.stringify(key)}:${canonicalStringify(val)}`);
  }

  return `{${pairs.join(',')}}`;
};

/**
 * Computes a 64-character hex SHA-256 digest over canonicalized ledger entry fields
 * chained to `prevHash`.
 */
export const computeLedgerEntryHash = (payload: LedgerEntryHashPayload): string => {
  const canonicalPayload = canonicalStringify({
    transactionId: payload.transactionId,
    idempotencyKey: payload.idempotencyKey,
    tenantId: payload.tenantId,
    type: payload.type,
    amountUsd: Number(payload.amountUsd),
    feeUsd: Number(payload.feeUsd),
    netAmountUsd: Number(payload.netAmountUsd),
    counterparty: payload.counterparty.trim(),
    prevHash: payload.prevHash,
  });

  return crypto.createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');
};

/**
 * Signs a SHA-256 ledger entry hash using the RSA-2048 private key (RSA-SHA256, base64).
 */
export const signHashWithRsa = (entryHash: string): string => {
  const { privateKeyPem } = ensureRsaKeypair();
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(entryHash, 'utf8');
  signer.end();
  return signer.sign(privateKeyPem, 'base64');
};

/**
 * Verifies an RSA-SHA256 base64 signature against an entry hash using the RSA-2048 public key.
 */
export const verifyHashSignature = (entryHash: string, signature: string): boolean => {
  if (!entryHash || !signature) {
    return false;
  }

  try {
    const { publicKeyPem } = ensureRsaKeypair();
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(entryHash, 'utf8');
    verifier.end();
    return verifier.verify(publicKeyPem, signature, 'base64');
  } catch {
    return false;
  }
};
