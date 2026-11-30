const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');
const { validateRequest } = require('../middleware/validate');
const {
  registerValidator,
  loginValidator,
  changePasswordValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../validators/authValidators');

/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user account (citizen auto-approved; operational roles require admin approval)
 *     security: []
 *     responses:
 *       201:
 *         description: Registered successfully
 */
router.post('/register', authLimiter, registerValidator, validateRequest, authController.register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Authenticate with email and password and receive JWT
 *     security: []
 *     responses:
 *       200:
 *         description: Authenticated successfully
 */
router.post('/login', authLimiter, loginValidator, validateRequest, authController.login);

router.post('/forgot-password', authLimiter, forgotPasswordValidator, validateRequest, authController.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidator, validateRequest, authController.resetPassword);

router.get('/me', authenticate, authController.getMe);
router.patch('/profile', authenticate, authController.updateProfile);
router.patch('/change-password', authenticate, changePasswordValidator, validateRequest, authController.changePassword);
router.post('/logout', authenticate, authController.logout);

module.exports = router;
