const AppError = require('../utils/AppError');

/**
 * Enforces backend role-based access control.
 * Never trust frontend role routing alone.
 */
function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Role '${req.user.role}' is not authorized to perform this operation.`,
          403
        )
      );
    }
    next();
  };
}

/**
 * Ensures operational accounts (rescue_team, volunteer, hospital_admin, relief_camp_admin)
 * have been approved by an administrator before performing operational actions.
 */
function requireApprovedAccount(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required.', 401));
  }
  if (req.user.role === 'admin' || req.user.role === 'citizen') {
    return next();
  }
  if (req.user.verificationStatus !== 'approved') {
    return next(
      new AppError(
        `Your ${req.user.role.replace(/_/g, ' ')} account is currently '${req.user.verificationStatus}'. Administrator approval is required before accessing operational actions.`,
        403
      )
    );
  }
  next();
}

module.exports = { authorizeRoles, requireApprovedAccount };
