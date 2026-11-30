const express = require('express');
const router = express.Router();
const hospitalController = require('../controllers/hospitalController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles, requireApprovedAccount } = require('../middleware/rbac');

router.use(authenticate);

router.get('/', hospitalController.listHospitals);
router.get('/me', authorizeRoles('hospital_admin'), hospitalController.getMyHospital);
router.patch(
  '/:id',
  authorizeRoles('hospital_admin', 'admin'),
  requireApprovedAccount,
  hospitalController.updateHospital
);

module.exports = router;
