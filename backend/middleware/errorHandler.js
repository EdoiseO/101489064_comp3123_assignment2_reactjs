const ApiError = require('../utils/ApiError');
module.exports = function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }
  let problem = error;
  if (error.type === 'entity.parse.failed') {
    problem = new ApiError(400, 'INVALID_JSON', 'Request body must contain valid JSON');
  } else if (error.type === 'entity.too.large') {
    problem = new ApiError(413, 'BODY_TOO_LARGE', 'Request body is too large');
  } else if (error.code === 11000) {
    problem = new ApiError(409, 'USER_EXISTS', 'Username or email already exists');
  } else if (error.name === 'ValidationError' || error.name === 'CastError' || error.name === 'StrictModeError') {
    problem = new ApiError(400, 'VALIDATION_ERROR', 'Request validation failed');
  }
  const known = problem instanceof ApiError;
  const status = known ? problem.status : 500;
  const code = known ? problem.code : 'INTERNAL_ERROR';
  let event = 'request_error';
  if (status === 403) {
    event = 'authorization_failure';
  } else if (status === 400) {
    event = 'validation_failure';
  }
  req.log(event, {
    requestId: req.requestId,
    status,
    code
  });
  const response = {
    success: false,
    error: { code, message: known ? problem.message : 'Internal server error' },
    requestId: req.requestId
  };
  if (known && problem.details) {
    response.error.details = problem.details;
  }
  res.status(status).json(response);
};
