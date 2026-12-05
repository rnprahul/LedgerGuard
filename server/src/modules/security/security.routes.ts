import { Router } from 'express';
import {
  getSecurityOverviewHandler,
  restoreTamperHandler,
  simulateTamperHandler,
  verifyChainHandler,
} from './security.controller';
import { requireAuthAndTenant } from '../../middleware/authGateway';
import { attachTenantDb } from '../../middleware/tenantContext';

const router = Router();

// Enforce authentication gateway and isolated database attachment on all security endpoints
router.use(requireAuthAndTenant);
router.use(attachTenantDb);

router.get('/overview', getSecurityOverviewHandler);
router.post('/verify-chain', verifyChainHandler);
router.post('/simulate-tamper', simulateTamperHandler);
router.post('/restore-tamper', restoreTamperHandler);

export default router;
