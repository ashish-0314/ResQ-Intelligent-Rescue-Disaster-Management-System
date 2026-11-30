const express = require('express');
const router = express.Router();
const resourceController = require('../controllers/resourceController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles, requireApprovedAccount } = require('../middleware/rbac');

router.use(authenticate);

router.get('/', authorizeRoles('admin', 'relief_camp_admin', 'rescue_team', 'hospital_admin'), resourceController.listResources);
router.post(
  '/',
  authorizeRoles('admin', 'relief_camp_admin'),
  requireApprovedAccount,
  resourceController.createResource
);
router.patch(
  '/:id',
  authorizeRoles('admin', 'relief_camp_admin'),
  requireApprovedAccount,
  resourceController.updateResource
);
router.post(
  '/allocate',
  authorizeRoles('admin', 'relief_camp_admin'),
  requireApprovedAccount,
  resourceController.allocateResource
);
router.get(
  '/allocations',
  authorizeRoles('admin', 'relief_camp_admin', 'rescue_team'),
  resourceController.listAllocations
);

module.exports = router;
