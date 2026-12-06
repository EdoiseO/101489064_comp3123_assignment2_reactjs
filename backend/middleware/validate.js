const ApiError = require('../utils/ApiError');

function validate(schema, location = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[location]);
    if (!parsed.success) {
      const details = parsed.error.issues.map(issue => ({
        field: issue.path.join('.') || location,
        message: issue.message
      }));
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
    }
    req.validated = { ...req.validated, [location]: parsed.data };
    next();
  };
}
module.exports = validate;
