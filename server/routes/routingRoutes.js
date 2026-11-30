const express = require('express');
const router = express.Router();
const routingController = require('../controllers/routingController');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

/**
 * @swagger
 * /routing/calculate:
 *   get:
 *     tags: [Routing]
 *     summary: Calculate estimated driving route and alternatives via OSRM with disaster safety disclaimer
 */
router.get('/calculate', routingController.getRoute);

module.exports = router;
