import { 
  AuthUser, 
  TenantContextData, 
  UpdateTenantProfilePayload,
  UpdateTenantProfileResponse,
  BillingSummaryResponse, 
  BillingTransactionsResponse, 
  CreateBillingTransactionPayload, 
  CreateBillingTransactionResponse,
  GatewayHealthResponse,
  AnalyticsRange,
  FinancialAnalyticsResponse,
  SecurityOverviewResponse,
  ChainVerificationResult,
  TamperSimulationResponse,
  RestoreTamperResponse
} from '../types';

const TOKEN_KEY = 'ledgerguard_token';

export const getStoredToken = (): string | null => {
  return localStorage.getItem(TOKEN_KEY);
};

export const setStoredToken = (token: string): void => {
  localStorage.setItem(TOKEN_KEY, token);
};

export const clearStoredToken = (): void => {
  localStorage.removeItem(TOKEN_KEY);
};

// Unauthorized callback registry for auto-logout
type UnauthorizedListener = () => void;
const unauthorizedListeners: Set<UnauthorizedListener> = new Set();

export const onUnauthorized = (listener: UnauthorizedListener): (() => void) => {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
};

const notifyUnauthorized = () => {
  clearStoredToken();
  unauthorizedListeners.forEach((listener) => {
    try {
      listener();
    } catch (err) {
      console.error('Error in unauthorized listener:', err);
    }
  });
};

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
}

/**
 * Universal fetch wrapper with automatic JWT token attachment and 401 interceptor
 */
async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  const json: ApiResponse<T> = await response.json().catch(() => ({
    success: false,
    message: `Server returned non-JSON response (${response.status})`,
  }));

  if (response.status === 401) {
    notifyUnauthorized();
    throw new Error(json.message || 'Session expired or invalid credentials');
  }

  if (!response.ok || !json.success) {
    throw new Error(json.message || `Request failed with status ${response.status}`);
  }

  return json.data as T;
}

/**
 * Authenticates user credentials via POST /api/v1/auth/login
 */
export async function loginRequest(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  return apiFetch<{ token: string; user: AuthUser }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

/**
 * Verifies JWT token and retrieves identity via GET /api/v1/auth/me
 */
export async function fetchCurrentUser(): Promise<{
  user: AuthUser;
  tenantContext: { tenantId: string; tenantName: string };
}> {
  return apiFetch<{
    user: AuthUser;
    tenantContext: { tenantId: string; tenantName: string };
  }>('/api/v1/auth/me', {
    method: 'GET',
  });
}

/**
 * Resolves current tenant's isolated database profile & audit logs via GET /api/v1/tenant/context
 */
export async function fetchTenantContext(): Promise<TenantContextData> {
  return apiFetch<TenantContextData>('/api/v1/tenant/context', {
    method: 'GET',
  });
}

/**
 * Updates tenant profile configuration (monthly quota and/or isolation zone)
 * via PATCH /api/v1/tenant/profile and returns refreshed tenant context and audit logs.
 */
export async function updateTenantProfile(
  payload: UpdateTenantProfilePayload
): Promise<TenantContextData> {
  await apiFetch<UpdateTenantProfileResponse>('/api/v1/tenant/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return fetchTenantContext();
}

/**
 * Retrieves the current tenant's account balance and recent transactions via GET /api/v1/billing/summary
 */
export async function fetchBillingSummary(): Promise<BillingSummaryResponse> {
  return apiFetch<BillingSummaryResponse>('/api/v1/billing/summary', {
    method: 'GET',
  });
}

/**
 * Retrieves paginated ledger transactions isolated to the current tenant via GET /api/v1/billing/transactions
 */
export async function fetchBillingTransactions(params?: {
  page?: number;
  limit?: number;
  status?: string;
  type?: string;
}): Promise<BillingTransactionsResponse> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  if (params?.status && params.status !== 'All') query.set('status', params.status);
  if (params?.type && params.type !== 'All') query.set('type', params.type);

  const qs = query.toString();
  const endpoint = qs ? `/api/v1/billing/transactions?${qs}` : '/api/v1/billing/transactions';

  return apiFetch<BillingTransactionsResponse>(endpoint, {
    method: 'GET',
  });
}

/**
 * Fetches live MongoDB $facet financial analytics for the authenticated tenant
 * via GET /api/v1/analytics/financials?range=${range}
 */
export async function fetchFinancialAnalytics(
  range: AnalyticsRange = '30d'
): Promise<FinancialAnalyticsResponse> {
  return apiFetch<FinancialAnalyticsResponse>(
    `/api/v1/analytics/financials?range=${encodeURIComponent(range)}`,
    {
      method: 'GET',
    }
  );
}

/**
 * Fetches live cryptographic security overview & audit logs via GET /api/v1/security/overview
 */
export async function fetchSecurityOverview(): Promise<SecurityOverviewResponse> {
  return apiFetch<SecurityOverviewResponse>('/api/v1/security/overview', {
    method: 'GET',
  });
}

/**
 * Verifies the SHA-256 hash chain and RSA-2048 signatures across the tenant's ledger
 * via POST /api/v1/security/verify-chain
 */
export async function verifyLedgerChain(): Promise<ChainVerificationResult> {
  return apiFetch<ChainVerificationResult>('/api/v1/security/verify-chain', {
    method: 'POST',
  });
}

/**
 * Simulates a silent database tamper (+$9,999.00) on the latest signed transaction
 * via POST /api/v1/security/simulate-tamper
 */
export async function simulateLedgerTamper(): Promise<TamperSimulationResponse> {
  return apiFetch<TamperSimulationResponse>('/api/v1/security/simulate-tamper', {
    method: 'POST',
  });
}

/**
 * Restores tampered transaction amount(s) to original values via POST /api/v1/security/restore-tamper
 */
export async function restoreLedgerTamper(): Promise<RestoreTamperResponse> {
  return apiFetch<RestoreTamperResponse>('/api/v1/security/restore-tamper', {
    method: 'POST',
  });
}

/**
 * Executes an atomic idempotent transaction via POST /api/v1/billing/transactions
 * Sends the Idempotency-Key header and returns { data, replayed }
 */
export async function submitBillingTransaction(
  payload: CreateBillingTransactionPayload,
  idempotencyKey: string
): Promise<{ data: CreateBillingTransactionResponse; replayed: boolean }> {
  const token = getStoredToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Idempotency-Key': idempotencyKey.trim(),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch('/api/v1/billing/transactions', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const json: ApiResponse<CreateBillingTransactionResponse> & { replayed?: boolean } = await response
    .json()
    .catch(() => ({
      success: false,
      message: `Server returned non-JSON response (${response.status})`,
    }));

  if (response.status === 401) {
    notifyUnauthorized();
    throw new Error(json.message || 'Session expired or invalid credentials');
  }

  if (!response.ok || !json.success) {
    throw new Error(json.message || `Transaction submission failed with status ${response.status}`);
  }

  const isReplayed =
    response.headers.get('x-idempotency-replayed') === 'true' || Boolean(json.replayed);

  return {
    data: json.data as CreateBillingTransactionResponse,
    replayed: isReplayed,
  };
}

/**
 * Probes the live API Gateway via GET /api/v1/health and measures round-trip latency in milliseconds
 */
export async function fetchGatewayHealth(): Promise<{
  health: GatewayHealthResponse;
  latencyMs: number;
}> {
  const startTime = performance.now();
  try {
    const response = await fetch('/api/v1/health', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - startTime));

    const json = (await response.json().catch(() => null)) as GatewayHealthResponse | null;

    if (!response.ok || !json || !json.success) {
      return {
        health: {
          success: false,
          service: 'LedgerGuard API Gateway',
          status: 'degraded',
          capabilities: {
            auth: 'unavailable',
            tenantIsolation: 'unavailable',
            distributedLock: 'unknown',
            idempotentLedger: 'unavailable',
          },
          timestamp: new Date().toISOString(),
        },
        latencyMs,
      };
    }

    return {
      health: json,
      latencyMs,
    };
  } catch {
    const latencyMs = Math.max(1, Math.round(performance.now() - startTime));
    return {
      health: {
        success: false,
        service: 'LedgerGuard API Gateway',
        status: 'unreachable',
        capabilities: {
          auth: 'unreachable',
          tenantIsolation: 'unreachable',
          distributedLock: 'unreachable',
          idempotentLedger: 'unreachable',
        },
        timestamp: new Date().toISOString(),
      },
      latencyMs,
    };
  }
}
