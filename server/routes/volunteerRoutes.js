const express = require('express');
const router = express.Router();
const volunteerController = require('../controllers/volunteerController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles, requireApprovedAccount } = require('../middleware/rbac');

router.use(authenticate);

router.get('/', authorizeRoles('admin', 'relief_camp_admin'), volunteerController.listVolunteers);
router.get('/me', authorizeRoles('volunteer'), volunteerController.getMyVolunteerProfile);
router.patch('/me', authorizeRoles('volunteer'), volunteerController.updateMyVolunteerProfile);
router.post(
  '/:id/tasks',
  authorizeRoles('admin', 'relief_camp_admin'),
  requireApprovedAccount,
  volunteerController.assignVolunteerTask
);
router.patch(
  '/tasks/:taskId',
  authorizeRoles('volunteer'),
  requireApprovedAccount,
  volunteerController.updateVolunteerTaskStatus
);

module.exports = router;
