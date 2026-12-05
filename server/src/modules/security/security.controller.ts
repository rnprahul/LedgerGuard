import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../middleware/errorHandler';
import {
  getTenantSecurityOverview,
  restoreTamperedTx,
  simulateTamperOnLatestTx,
  verifyTenantLedgerChain,
} from './security.service';

/**
 * @route   GET /api/v1/security/overview
 * @desc    Retrieves cryptographic security overview, public key metadata, and recent audit logs
 * @access  Protected (requireAuthAndTenant + attachTenantDb)
 */
export const getSecurityOverviewHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.tenantDb || !req.auth) {
    return next(new AppError('Tenant database context not established', 500, 'CONTEXT_ERROR'));
  }

  try {
    const data = await getTenantSecurityOverview(req.tenantDb, req.auth.tenantId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/v1/security/verify-chain
 * @desc    Verifies SHA-256 hash linkage and RSA-2048 signatures across tenant ledger transactions
 * @access  Protected (requireAuthAndTenant + attachTenantDb)
 */
export const verifyChainHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.tenantDb || !req.auth) {
    return next(new AppError('Tenant database context not established', 500, 'CONTEXT_ERROR'));
  }

  try {
    const data = await verifyTenantLedgerChain(
      req.tenantDb,
      req.auth.tenantId,
      req.auth.email
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/v1/security/simulate-tamper
 * @desc    Injects a simulated direct-DB amount mutation on the latest signed transaction
 * @access  Protected (requireAuthAndTenant + attachTenantDb)
 */
export const simulateTamperHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.tenantDb || !req.auth) {
    return next(new AppError('Tenant database context not established', 500, 'CONTEXT_ERROR'));
  }

  try {
    const data = await simulateTamperOnLatestTx(
      req.tenantDb,
      req.auth.tenantId,
      req.auth.email
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/v1/security/restore-tamper
 * @desc    Restores original transaction amounts after a tamper simulation
 * @access  Protected (requireAuthAndTenant + attachTenantDb)
 */
export const restoreTamperHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.tenantDb || !req.auth) {
    return next(new AppError('Tenant database context not established', 500, 'CONTEXT_ERROR'));
  }

  try {
    const data = await restoreTamperedTx(
      req.tenantDb,
      req.auth.tenantId,
      req.auth.email
    );
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};
