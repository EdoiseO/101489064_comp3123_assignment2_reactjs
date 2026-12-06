const express = require('express');
const receivePicture = require('../middleware/picture');
const validate = require('../middleware/validate');
const schemas = require('../validators/schemas');
const authenticate = require('../middleware/authenticate');
const controller = require('../controllers/employeeController');
const router = express.Router();

router.use((req, res, next) => {
  req.logRoutePrefix = '/api/v1/emp';
  next();
});
router.use(authenticate);

router.get('/employees', validate(schemas.emptyQuery, 'query'), controller.list);
router.post('/employees',
  validate(schemas.emptyQuery, 'query'),
  receivePicture,
  validate(schemas.employee),
  controller.create
);
router.get('/employees/search', validate(schemas.search, 'query'), controller.search);
router.get('/employees/:eid',
  validate(schemas.emptyQuery, 'query'),
  validate(schemas.idParams, 'params'),
  controller.get
);
router.put('/employees/:eid',
  validate(schemas.emptyQuery, 'query'),
  validate(schemas.idParams, 'params'),
  receivePicture,
  validate(schemas.employee),
  controller.update
);
router.delete('/employees', validate(schemas.deleteQuery, 'query'), controller.remove);

module.exports = router;
