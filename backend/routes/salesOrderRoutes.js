const express = require('express');
const {
  getSalesOrders,
  getSalesOrderById,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
} = require('../controllers/salesOrderController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { salesOrderValidator } = require('../validators');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getSalesOrders)
  .post(authorize('Admin', 'Manager', 'Staff'), salesOrderValidator, validate, createSalesOrder);

router
  .route('/:id')
  .get(getSalesOrderById)
  .put(authorize('Admin', 'Manager', 'Staff'), updateSalesOrder)
  .delete(authorize('Admin', 'Manager'), deleteSalesOrder);

module.exports = router;
