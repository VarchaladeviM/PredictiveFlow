const { validationResult } = require('express-validator');
const AppError = require('../utils/AppError');

const validate = (req, res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const formatted = result.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    return next(new AppError(formatted[0].message, 400, formatted));
  }
  next();
};

module.exports = validate;
