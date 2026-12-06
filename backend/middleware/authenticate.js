const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { jwtSecret } = require('../config/settings');

async function authenticate(req, res, next) {
  const header = req.get('Authorization');
  if (!header || !/^Bearer [^\s]+$/i.test(header)) {
    throw new ApiError(401, 'TOKEN_REQUIRED', 'A Bearer token is required');
  }

  let payload;
  try {
    payload = jwt.verify(header.slice(7), jwtSecret, {
      algorithms: ['HS256'],
      issuer: 'comp3123-assignment2',
      audience: 'employee-api'
    });
  } catch (error) {
    const code = error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID';
    throw new ApiError(401, code, 'Token is invalid or expired');
  }

  if (typeof payload !== 'object' || !/^[0-9a-f]{24}$/i.test(payload.sub || '')) {
    throw new ApiError(401, 'TOKEN_INVALID', 'Token is invalid or expired');
  }
  const user = await User.findById(payload.sub).select('_id');
  if (!user) {
    throw new ApiError(401, 'TOKEN_INVALID', 'Token is invalid or expired');
  }

  req.userId = user._id;
  next();
}

module.exports = authenticate;
