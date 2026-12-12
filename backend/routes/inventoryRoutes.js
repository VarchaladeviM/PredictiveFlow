const express = require('express');
const {
  getInventory,
  adjustStock,
  getStockMovements,
} = require('../controllers/inventoryController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { stockAdjustmentValidator } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/', getInventory);
router.get('/movements', getStockMovements);
router.post(
  '/adjust',
  authorize('Admin', 'Manager', 'Staff'),
  stockAdjustmentValidator,
  validate,
  adjustStock
);

module.exports = router;
