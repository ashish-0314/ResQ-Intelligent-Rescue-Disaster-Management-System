const express = require('express');
const router = express.Router();
const rescueTeamController = require('../controllers/rescueTeamController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles, requireApprovedAccount } = require('../middleware/rbac');

router.use(authenticate);

/**
 * @swagger
 * /rescue-teams:
 *   get:
 *     tags: [RescueTeams]
 *     summary: List rescue teams (supports specialization, availability, and geospatial filters)
 */
router.get('/', authorizeRoles('admin', 'rescue_team', 'hospital_admin', 'relief_camp_admin'), rescueTeamController.listRescueTeams);

router.get('/me', authorizeRoles('rescue_team'), rescueTeamController.getMyTeam);
router.patch('/me', authorizeRoles('rescue_team'), requireApprovedAccount, rescueTeamController.updateMyTeam);
router.patch('/me/location', authorizeRoles('rescue_team'), requireApprovedAccount, rescueTeamController.updateTeamLocation);

router.get('/members', authorizeRoles('rescue_team', 'admin'), rescueTeamController.listTeamMembers);
router.post('/members', authorizeRoles('rescue_team'), requireApprovedAccount, rescueTeamController.addTeamMember);
router.patch('/members/:memberId', authorizeRoles('rescue_team'), requireApprovedAccount, rescueTeamController.updateTeamMember);
router.delete('/members/:memberId', authorizeRoles('rescue_team'), requireApprovedAccount, rescueTeamController.removeTeamMember);

module.exports = router;
