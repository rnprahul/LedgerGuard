import { Router, Request, Response, NextFunction } from 'express';
import { AppError } from '../../middleware/errorHandler';
import { requireAuthAndTenant } from '../../middleware/authGateway';
import { attachTenantDb } from '../../middleware/tenantContext';
import {
  getTenantSecurityOverview,
  restoreTamperedTx,
  simulateTamperOnLatestTx,
  verifyTenantLedgerChain,
} from './security.service';

const router = Router();

// Enforce authentication gateway and isolated database attachment on all security endpoints
router.use(requireAuthAndTenant);
router.use(attachTenantDb);

const handleSecurityRoute =
  (fn: (req: Request) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.tenantDb || !req.auth) {
      return next(new AppError('Tenant database context not established', 500, 'CONTEXT_ERROR'));
    }

    try {
      const data = await fn(req);
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };

/**
 * @route   GET /api/v1/security/overview
 * @desc    Retrieves cryptographic security overview, public key metadata, and recent audit logs
 */
router.get(
  '/overview',
  handleSecurityRoute((req) => getTenantSecurityOverview(req.tenantDb!, req.auth!.tenantId))
);

/**
 * @route   POST /api/v1/security/verify-chain
 * @desc    Verifies SHA-256 hash linkage and RSA-2048 signatures across tenant ledger transactions
 */
router.post(
  '/verify-chain',
  handleSecurityRoute((req) =>
    verifyTenantLedgerChain(req.tenantDb!, req.auth!.tenantId, req.auth!.email)
  )
);

/**
 * @route   POST /api/v1/security/simulate-tamper
 * @desc    Injects a simulated direct-DB amount mutation on the latest signed transaction
 */
router.post(
  '/simulate-tamper',
  handleSecurityRoute((req) =>
    simulateTamperOnLatestTx(req.tenantDb!, req.auth!.tenantId, req.auth!.email)
  )
);

/**
 * @route   POST /api/v1/security/restore-tamper
 * @desc    Restores original transaction amounts after a tamper simulation
 */
router.post(
  '/restore-tamper',
  handleSecurityRoute((req) =>
    restoreTamperedTx(req.tenantDb!, req.auth!.tenantId, req.auth!.email)
  )
);

export default router;
