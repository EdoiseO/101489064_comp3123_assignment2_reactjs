const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { jwtSecret, jwtExpiresIn } = require('../config/settings');
// Compare even when the account is absent to reduce account-enumeration timing differences.
const dummyHash = bcrypt.hashSync('not-a-real-account-password', 12);

async function signup(req, res) {
  const user = new User(req.validated.body);
  await user.save();
  req.log('signup_success', { requestId: req.requestId, status: 201 });
  res.status(201).json({ success: true, data: { user } });
}

async function login(req, res) {
  const input = req.validated.body;
  const lookup = input.username ? { username: input.username } : { email: input.email };
  const user = await User.findOne(lookup).select('+password');
  const matches = await bcrypt.compare(input.password, user ? user.password : dummyHash);

  if (!user || !matches) {
    req.log('login_failure', { requestId: req.requestId, status: 401 });
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid username/email or password');
  }

  const token = jwt.sign({}, jwtSecret, {
    subject: user._id.toString(),
    expiresIn: jwtExpiresIn,
    algorithm: 'HS256',
    issuer: 'comp3123-assignment2',
    audience: 'employee-api'
  });
  req.log('login_success', { requestId: req.requestId, status: 200 });
  res.json({ success: true, data: { token, token_type: 'Bearer', user } });
}

module.exports = { signup, login };
