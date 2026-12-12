const express = require('express');
const {
  getForecasts,
  getProductForecast,
  triggerRecalculate,
} = require('../controllers/forecastController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getForecasts);
router.get('/product/:productId', getProductForecast);
router.post('/recalculate', authorize('Admin', 'Manager'), triggerRecalculate);

module.exports = router;
