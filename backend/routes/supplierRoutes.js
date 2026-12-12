const express = require('express');
const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} = require('../controllers/supplierController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { supplierValidator } = require('../validators');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getSuppliers)
  .post(authorize('Admin', 'Manager'), supplierValidator, validate, createSupplier);

router
  .route('/:id')
  .get(getSupplierById)
  .put(authorize('Admin', 'Manager'), supplierValidator, validate, updateSupplier)
  .delete(authorize('Admin', 'Manager'), deleteSupplier);

module.exports = router;
