import { Router, Request, Response, NextFunction } from 'express';
import { AnalyticsRange, getTenantFinancialAnalytics } from './analytics.service';
import { AppError } from '../../middleware/errorHandler';
import { requireAuthAndTenant } from '../../middleware/authGateway';
import { attachTenantDb } from '../../middleware/tenantContext';

const VALID_RANGES: AnalyticsRange[] = ['7d', '30d', '90d'];

const router = Router();

// Enforce authentication gateway and isolated database attachment on all analytics endpoints
router.use(requireAuthAndTenant);
router.use(attachTenantDb);

/**
 * @route   GET /api/v1/analytics/financials
 * @desc    Runs MongoDB $facet aggregation pipeline inside the tenant's isolated database
 * @access  Protected (requireAuthAndTenant + attachTenantDb)
 */
router.get('/financials', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  if (!req.tenantDb || !req.auth) {
    return next(new AppError('Tenant database context not established', 500, 'CONTEXT_ERROR'));
  }

  const rawRange = req.query.range;
  let range: AnalyticsRange = '30d';

  if (rawRange !== undefined && rawRange !== '') {
    if (typeof rawRange !== 'string' || !VALID_RANGES.includes(rawRange as AnalyticsRange)) {
      return next(
        new AppError(
          `Invalid 'range' query parameter. Must be one of: ${VALID_RANGES.join(', ')}`,
          400,
          'VALIDATION_ERROR'
        )
      );
    }
    range = rawRange as AnalyticsRange;
  }

  try {
    const data = await getTenantFinancialAnalytics(req.tenantDb, req.auth.tenantId, range);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
