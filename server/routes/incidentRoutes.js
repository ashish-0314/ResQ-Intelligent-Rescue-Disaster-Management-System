const express = require('express');
const router = express.Router();
const incidentController = require('../controllers/incidentController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');
const { uploadIncidentImages } = require('../middleware/upload');

router.use(authenticate);

/**
 * @swagger
 * /incidents:
 *   post:
 *     tags: [Incidents]
 *     summary: Submit a new emergency / SOS report (supports multipart image uploads)
 */
router.post(
  '/',
  authorizeRoles('citizen', 'admin', 'volunteer'),
  uploadIncidentImages.array('images', 5),
  incidentController.createIncident
);

/**
 * @swagger
 * /incidents:
 *   get:
 *     tags: [Incidents]
 *     summary: List emergencies with pagination, status/category/severity/priority and geospatial filtering
 */
router.get('/', incidentController.listIncidents);

router.get('/:id', incidentController.getIncidentById);
router.patch('/:id/verify', authorizeRoles('admin'), incidentController.verifyIncident);
router.patch('/:id/priority', authorizeRoles('admin'), incidentController.overridePriority);
router.patch('/:id/cancel', authorizeRoles('citizen', 'admin'), incidentController.cancelIncident);
router.post('/:id/ai-analyze', authorizeRoles('admin'), incidentController.runAiAnalysis);

module.exports = router;
