const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { authorizeRoles } = require('../middleware/rbac');

router.use(authenticate, authorizeRoles('admin'));

/**
 * @swagger
 * /users:
 *   get:
 *     tags: [Users]
 *     summary: List users with role, verification status, and search filters (Admin only)
 */
router.get('/', userController.listUsers);
router.patch('/:id/verification', userController.updateUserVerification);
router.patch('/:id/active', userController.toggleUserActive);

module.exports = router;
