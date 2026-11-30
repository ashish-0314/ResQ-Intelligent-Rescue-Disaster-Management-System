const express = require('express');
const router = express.Router();
const highRiskZoneController = require('../controllers/highRiskZoneController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');

router.use(authenticate);

router.get('/', highRiskZoneController.listZones);
router.post('/', authorizeRoles('admin'), highRiskZoneController.createZone);
router.patch('/:id', authorizeRoles('admin'), highRiskZoneController.updateZone);
router.delete('/:id', authorizeRoles('admin'), highRiskZoneController.deleteZone);

module.exports = router;
