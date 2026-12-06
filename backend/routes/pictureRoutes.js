const express = require('express');
const authenticate = require('../middleware/authenticate');
const Employee = require('../models/Employee');
const ApiError = require('../utils/ApiError');
const { directory, namePattern } = require('../utils/pictures');

const router = express.Router();
router.get('/:name', authenticate, async (req, res, next) => {
  const { name } = req.params;
  if (!namePattern.test(name) || !await Employee.exists({ user: req.userId, profile_picture: '/uploads/' + name })) {
    throw new ApiError(404, 'PICTURE_NOT_FOUND', 'Picture not found.');
  }
  res.set('Cross-Origin-Resource-Policy', 'cross-origin');
  res.sendFile(name, { root: directory, cacheControl: false, dotfiles: 'deny' }, error => {
    if (error) next(error.status === 404 ? new ApiError(404, 'PICTURE_NOT_FOUND', 'Picture not found.') : error);
  });
});
module.exports = router;
