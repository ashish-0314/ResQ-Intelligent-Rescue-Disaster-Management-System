const express = require('express');
const router = express.Router();
const assignmentController = require('../controllers/assignmentController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles, requireApprovedAccount } = require('../middleware/rbac');

router.use(authenticate);

/**
 * @swagger
 * /assignments/recommend/{incidentId}:
 *   get:
 *     tags: [Assignments]
 *     summary: Get intelligently ranked rescue team recommendations for an incident (Admin only)
 */
router.get('/recommend/:incidentId', authorizeRoles('admin'), assignmentController.getRecommendations);

/**
 * @swagger
 * /assignments:
 *   post:
 *     tags: [Assignments]
 *     summary: Assign or reassign a rescue team to an incident (Admin only)
 */
router.post('/', authorizeRoles('admin'), assignmentController.assignTeam);
router.get('/', authorizeRoles('admin', 'rescue_team'), assignmentController.listAssignments);
router.patch(
  '/:id/status',
  authorizeRoles('rescue_team', 'admin'),
  requireApprovedAccount,
  assignmentController.updateAssignmentStatus
);
router.post(
  '/:id/notes',
  authorizeRoles('rescue_team', 'admin'),
  requireApprovedAccount,
  assignmentController.addMissionNote
);

module.exports = router;
