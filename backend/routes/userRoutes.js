const express = require('express');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const controller = require('../controllers/userController');
const router = express.Router();

router.use((req, res, next) => {
  req.logRoutePrefix = '/api/v1/user';
  next();
});
router.use(validate(schemas.emptyQuery, 'query'));
router.post('/signup', validate(schemas.signup), controller.signup);
router.post('/login', validate(schemas.login), controller.login);

module.exports = router;
