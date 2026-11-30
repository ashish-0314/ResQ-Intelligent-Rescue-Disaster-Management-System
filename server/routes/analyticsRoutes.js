const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');

router.use(authenticate, authorizeRoles('admin'));

router.get('/dashboard', analyticsController.getDashboardAnalytics);
router.get('/ai-trends', analyticsController.getAiTrendAnalysis);
router.get('/audit-logs', analyticsController.listAuditLogs);

module.exports = router;
