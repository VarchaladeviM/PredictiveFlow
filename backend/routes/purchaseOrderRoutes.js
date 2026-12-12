const express = require('express');
const {
  getPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  updatePurchaseOrderStatus,
  receivePurchaseOrder,
  deletePurchaseOrder,
} = require('../controllers/purchaseOrderController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { purchaseOrderValidator } = require('../validators');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getPurchaseOrders)
  .post(authorize('Admin', 'Manager'), purchaseOrderValidator, validate, createPurchaseOrder);

router
  .route('/:id')
  .get(getPurchaseOrderById)
  .put(authorize('Admin', 'Manager'), updatePurchaseOrder)
  .delete(authorize('Admin', 'Manager'), deletePurchaseOrder);

router.patch('/:id/status', authorize('Admin', 'Manager'), updatePurchaseOrderStatus);
router.post('/:id/receive', authorize('Admin', 'Manager', 'Staff'), receivePurchaseOrder);

module.exports = router;
