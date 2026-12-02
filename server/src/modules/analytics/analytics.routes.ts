import { Router } from 'express';
import { getFinancialAnalyticsHandler } from './analytics.controller';
import { requireAuthAndTenant } from '../../middleware/authGateway';
import { attachTenantDb } from '../../middleware/tenantContext';

const router = Router();

// Enforce authentication gateway and isolated database attachment on all analytics endpoints
router.use(requireAuthAndTenant);
router.use(attachTenantDb);

/**
 * @route   GET /api/v1/analytics/financials
 * @desc    Get live MongoDB $facet financial analytics for the authenticated tenant
 * @access  Protected
 */
router.get('/financials', getFinancialAnalyticsHandler);

export default router;
