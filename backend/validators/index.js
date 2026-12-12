const { body } = require('express-validator');

const loginValidator = [
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

const registerValidator = [
  body('name').trim().notEmpty().withMessage('Full name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

const productValidator = [
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('sku').trim().notEmpty().withMessage('SKU is required'),
  body('category').trim().notEmpty().withMessage('Category is required'),
  body('unitPrice').isFloat({ min: 0 }).withMessage('Unit price must be a non-negative number'),
  body('reorderLevel').isInt({ min: 0 }).withMessage('Reorder level must be a non-negative integer'),
];

const supplierValidator = [
  body('name').trim().notEmpty().withMessage('Supplier name is required'),
  body('code').trim().notEmpty().withMessage('Supplier code is required'),
  body('contactPerson').trim().notEmpty().withMessage('Contact person is required'),
  body('email').trim().isEmail().withMessage('Valid supplier email is required'),
  body('phone').trim().notEmpty().withMessage('Phone number is required'),
];

const warehouseValidator = [
  body('name').trim().notEmpty().withMessage('Warehouse name is required'),
  body('code').trim().notEmpty().withMessage('Warehouse code is required'),
  body('location.city').trim().notEmpty().withMessage('Warehouse city is required'),
  body('capacity').isInt({ min: 1 }).withMessage('Capacity must be at least 1'),
];

const stockAdjustmentValidator = [
  body('product').isMongoId().withMessage('Valid product ID is required'),
  body('warehouse').isMongoId().withMessage('Valid warehouse ID is required'),
  body('type').isIn(['IN', 'OUT', 'ADJUSTMENT']).withMessage('Type must be IN, OUT, or ADJUSTMENT'),
  body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
  body('reason').trim().notEmpty().withMessage('Reason for stock movement is required'),
];

const stockTransferValidator = [
  body('product').isMongoId().withMessage('Valid product ID is required'),
  body('fromWarehouse').isMongoId().withMessage('Valid source warehouse is required'),
  body('toWarehouse').isMongoId().withMessage('Valid destination warehouse is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Transfer quantity must be at least 1'),
];

const purchaseOrderValidator = [
  body('supplier').isMongoId().withMessage('Valid supplier ID is required'),
  body('warehouse').isMongoId().withMessage('Valid warehouse ID is required'),
  body('expectedDeliveryDate').isISO8601().withMessage('Valid expected delivery date is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one line item is required'),
  body('items.*.product').isMongoId().withMessage('Each item must have a valid product ID'),
  body('items.*.quantityOrdered').isInt({ min: 1 }).withMessage('Ordered quantity must be at least 1'),
  body('items.*.unitCost').isFloat({ min: 0 }).withMessage('Unit cost must be non-negative'),
];

const salesOrderValidator = [
  body('customerName').trim().notEmpty().withMessage('Customer name is required'),
  body('warehouse').isMongoId().withMessage('Valid warehouse ID is required'),
  body('items').isArray({ min: 1 }).withMessage('At least one line item is required'),
  body('items.*.product').isMongoId().withMessage('Each item must have a valid product ID'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
];

const userCreateValidator = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['Admin', 'Manager', 'Staff']).withMessage('Invalid role'),
];

module.exports = {
  loginValidator,
  registerValidator,
  productValidator,
  supplierValidator,
  warehouseValidator,
  stockAdjustmentValidator,
  stockTransferValidator,
  purchaseOrderValidator,
  salesOrderValidator,
  userCreateValidator,
};
