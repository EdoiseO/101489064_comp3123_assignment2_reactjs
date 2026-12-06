const multer = require('multer');
const ApiError = require('../utils/ApiError');

const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 7, parts: 10, fieldSize: 2048 },
  fileFilter: (_req, file, next) => {
    if (!allowed.has(file.mimetype)) {
      return next(new ApiError(400, 'IMAGE_TYPE', 'Choose a JPEG, PNG or WebP image.'));
    }
    next(null, true);
  }
}).single('profile_picture');

module.exports = function receivePicture(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  upload(req, res, error => {
    if (error) {
      if (error instanceof ApiError) return next(error);
      if (error.code === 'LIMIT_FILE_SIZE') {
        return next(new ApiError(413, 'IMAGE_SIZE', 'The profile picture must be 2 MB or smaller.'));
      }
      return next(new ApiError(400, 'INVALID_UPLOAD', 'Send one profile picture and the employee fields.'));
    }
    if (typeof req.body?.salary === 'string' && req.body.salary.trim()) {
      req.body.salary = Number(req.body.salary);
    }
    next();
  });
};
