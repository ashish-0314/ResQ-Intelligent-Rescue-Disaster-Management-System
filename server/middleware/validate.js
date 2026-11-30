const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

function validateRequest(req, _res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formatted = errors.array().map((e) => ({
      field: e.path || e.param,
      message: e.msg,
    }));
    return next(new AppError(formatted[0].message || 'Validation failed', 400, formatted));
  }
  next();
}

module.exports = { validateRequest };
