const express = require('express');
const router = express.Router();
const shelterController = require('../controllers/shelterController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles, requireApprovedAccount } = require('../middleware/rbac');

router.use(authenticate);

router.get('/', shelterController.listShelters);
router.get('/me', authorizeRoles('relief_camp_admin'), shelterController.getMyShelter);
router.patch(
  '/:id',
  authorizeRoles('relief_camp_admin', 'admin'),
  requireApprovedAccount,
  shelterController.updateShelter
);

module.exports = router;
