const express = require('express');
const {
  getWarehouses,
  getWarehouseById,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
  transferStock,
  getTransferHistory,
} = require('../controllers/warehouseController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { warehouseValidator, stockTransferValidator } = require('../validators');

const router = express.Router();

router.use(protect);

router.get('/transfers/history', getTransferHistory);
router.post(
  '/transfer',
  authorize('Admin', 'Manager', 'Staff'),
  stockTransferValidator,
  validate,
  transferStock
);

router
  .route('/')
  .get(getWarehouses)
  .post(authorize('Admin', 'Manager'), warehouseValidator, validate, createWarehouse);

router
  .route('/:id')
  .get(getWarehouseById)
  .put(authorize('Admin', 'Manager'), warehouseValidator, validate, updateWarehouse)
  .delete(authorize('Admin', 'Manager'), deleteWarehouse);

module.exports = router;
