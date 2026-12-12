const express = require('express');
const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
} = require('../controllers/productController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { productValidator } = require('../validators');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(getProducts)
  .post(authorize('Admin', 'Manager'), productValidator, validate, createProduct);

router
  .route('/:id')
  .get(getProductById)
  .put(authorize('Admin', 'Manager'), productValidator, validate, updateProduct)
  .delete(authorize('Admin', 'Manager'), deleteProduct);

module.exports = router;
