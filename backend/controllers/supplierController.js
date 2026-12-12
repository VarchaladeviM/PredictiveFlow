const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');

const getSuppliers = asyncHandler(async (req, res) => {
  const { search = '', status = '', page = 1, limit = 15 } = req.query;
  const query = {};

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { contactPerson: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }
  if (status) query.status = status;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [suppliers, total] = await Promise.all([
    Supplier.find(query).sort({ reliabilityScore: -1, createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Supplier.countDocuments(query),
  ]);

  sendResponse(res, 200, {
    data: suppliers,
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  });
});

const getSupplierById = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id).lean();
  if (!supplier) throw new AppError('Supplier not found', 404);

  const deliveryHistory = await PurchaseOrder.find({ supplier: supplier._id })
    .populate('warehouse', 'name code')
    .sort({ orderDate: -1 })
    .limit(20)
    .lean();

  sendResponse(res, 200, {
    data: {
      ...supplier,
      deliveryHistory,
    },
  });
});

const createSupplier = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    code: req.body.code.toUpperCase().trim(),
  };
  const supplier = await Supplier.create(payload);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'CREATE_SUPPLIER',
    module: 'Suppliers',
    description: `Added supplier ${supplier.name} (${supplier.code})`,
    entityType: 'Supplier',
    entityId: supplier._id,
  });

  sendResponse(res, 201, { message: 'Supplier created successfully', data: supplier });
});

const updateSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404);

  const updates = { ...req.body };
  if (updates.code) updates.code = updates.code.toUpperCase().trim();

  Object.assign(supplier, updates);
  await supplier.save();

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'UPDATE_SUPPLIER',
    module: 'Suppliers',
    description: `Updated supplier ${supplier.name} (${supplier.code})`,
    entityType: 'Supplier',
    entityId: supplier._id,
  });

  sendResponse(res, 200, { message: 'Supplier updated successfully', data: supplier });
});

const deleteSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404);

  const openPOs = await PurchaseOrder.countDocuments({
    supplier: supplier._id,
    status: { $in: ['Pending', 'Approved', 'Ordered', 'Partially Received'] },
  });

  if (openPOs > 0) {
    throw new AppError(
      `Cannot delete supplier with ${openPOs} active purchase order(s). Set status to Inactive instead.`,
      400
    );
  }

  await Supplier.findByIdAndDelete(req.params.id);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'DELETE_SUPPLIER',
    module: 'Suppliers',
    description: `Deleted supplier ${supplier.name} (${supplier.code})`,
    entityType: 'Supplier',
    entityId: supplier._id,
  });

  sendResponse(res, 200, { message: 'Supplier deleted successfully' });
});

module.exports = {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
};
