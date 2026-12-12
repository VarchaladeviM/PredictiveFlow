const Warehouse = require('../models/Warehouse');
const Inventory = require('../models/Inventory');
const StockTransfer = require('../models/StockTransfer');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { adjustWarehouseStock } = require('../services/inventoryService');
const { logActivity } = require('../services/activityService');
const { generateCode } = require('../utils/numberGenerator');
const { runWithTransaction } = require('../utils/transaction');

const getWarehouses = asyncHandler(async (req, res) => {
  const { search = '', status = '' } = req.query;
  const query = {};
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { code: { $regex: search, $options: 'i' } },
      { 'location.city': { $regex: search, $options: 'i' } },
    ];
  }
  if (status) query.status = status;

  const [warehouses, inventories] = await Promise.all([
    Warehouse.find(query).populate('manager', 'name email').sort({ createdAt: 1 }).lean(),
    Inventory.find().populate('product', 'unitPrice').lean(),
  ]);

  const usageMap = new Map();
  for (const inv of inventories) {
    const wid = String(inv.warehouse);
    const current = usageMap.get(wid) || { totalUnits: 0, totalValue: 0, skuCount: 0 };
    current.totalUnits += inv.quantity;
    current.totalValue += inv.quantity * (inv.product?.unitPrice || 0);
    if (inv.quantity > 0) current.skuCount += 1;
    usageMap.set(wid, current);
  }

  const enriched = warehouses.map((w) => {
    const stats = usageMap.get(String(w._id)) || { totalUnits: 0, totalValue: 0, skuCount: 0 };
    const utilizationPct = w.capacity > 0 ? Math.min(100, Math.round((stats.totalUnits / w.capacity) * 100)) : 0;
    return {
      ...w,
      totalUnits: stats.totalUnits,
      totalValue: Math.round(stats.totalValue * 100) / 100,
      skuCount: stats.skuCount,
      utilizationPct,
    };
  });

  sendResponse(res, 200, { data: enriched });
});

const getWarehouseById = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findById(req.params.id).populate('manager', 'name email').lean();
  if (!warehouse) throw new AppError('Warehouse not found', 404);

  const stock = await Inventory.find({ warehouse: warehouse._id })
    .populate('product', 'name sku category unitPrice reorderLevel unit')
    .sort({ quantity: -1 })
    .lean();

  sendResponse(res, 200, { data: { ...warehouse, stock } });
});

const createWarehouse = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    code: req.body.code.toUpperCase().trim(),
    manager: req.body.manager || null,
  };
  const warehouse = await Warehouse.create(payload);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'CREATE_WAREHOUSE',
    module: 'Warehouses',
    description: `Created warehouse ${warehouse.name} (${warehouse.code})`,
    entityType: 'Warehouse',
    entityId: warehouse._id,
  });

  sendResponse(res, 201, { message: 'Warehouse created successfully', data: warehouse });
});

const updateWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findById(req.params.id);
  if (!warehouse) throw new AppError('Warehouse not found', 404);

  const updates = { ...req.body };
  if (updates.code) updates.code = updates.code.toUpperCase().trim();
  if (updates.manager === '') updates.manager = null;

  Object.assign(warehouse, updates);
  await warehouse.save();

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'UPDATE_WAREHOUSE',
    module: 'Warehouses',
    description: `Updated warehouse ${warehouse.name} (${warehouse.code})`,
    entityType: 'Warehouse',
    entityId: warehouse._id,
  });

  sendResponse(res, 200, { message: 'Warehouse updated successfully', data: warehouse });
});

const deleteWarehouse = asyncHandler(async (req, res) => {
  const warehouse = await Warehouse.findById(req.params.id);
  if (!warehouse) throw new AppError('Warehouse not found', 404);

  const hasStock = await Inventory.findOne({ warehouse: warehouse._id, quantity: { $gt: 0 } });
  if (hasStock) {
    throw new AppError(
      'Cannot delete warehouse with stock on hand. Transfer all stock out first.',
      400
    );
  }

  await Inventory.deleteMany({ warehouse: warehouse._id });
  await Warehouse.findByIdAndDelete(req.params.id);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'DELETE_WAREHOUSE',
    module: 'Warehouses',
    description: `Deleted warehouse ${warehouse.name} (${warehouse.code})`,
    entityType: 'Warehouse',
    entityId: warehouse._id,
  });

  sendResponse(res, 200, { message: 'Warehouse deleted successfully' });
});

const transferStock = asyncHandler(async (req, res) => {
  const { product, fromWarehouse, toWarehouse, quantity, notes = '' } = req.body;
  const qtyNum = Number(quantity);

  if (String(fromWarehouse) === String(toWarehouse)) {
    throw new AppError('Source and destination warehouses must be different.', 400);
  }
  if (qtyNum <= 0) {
    throw new AppError('Transfer quantity must be greater than 0.', 400);
  }

  const transfer = await runWithTransaction(async (session) => {
    const transferNumber = generateCode('TRF');

    const [created] = await StockTransfer.create(
      [
        {
          transferNumber,
          product,
          fromWarehouse,
          toWarehouse,
          quantity: qtyNum,
          status: 'Completed',
          notes,
          initiatedBy: req.user._id,
          completedAt: new Date(),
        },
      ],
      { session: session || undefined }
    );

    const outRes = await adjustWarehouseStock({
      productId: product,
      warehouseId: fromWarehouse,
      delta: -qtyNum,
      movementType: 'TRANSFER_OUT',
      reason: `Stock transfer ${transferNumber} to destination warehouse`,
      referenceType: 'StockTransfer',
      referenceId: created._id,
      referenceNumber: transferNumber,
      userId: req.user._id,
      session,
    });

    const inRes = await adjustWarehouseStock({
      productId: product,
      warehouseId: toWarehouse,
      delta: qtyNum,
      movementType: 'TRANSFER_IN',
      reason: `Stock transfer ${transferNumber} from ${outRes.warehouse.name}`,
      referenceType: 'StockTransfer',
      referenceId: created._id,
      referenceNumber: transferNumber,
      userId: req.user._id,
      session,
    });

    await logActivity(
      {
        user: req.user._id,
        userName: req.user.name,
        action: 'STOCK_TRANSFER',
        module: 'Warehouses',
        description: `Transferred ${qtyNum} units of ${outRes.product.name} from ${outRes.warehouse.name} to ${inRes.warehouse.name} (${transferNumber})`,
        entityType: 'StockTransfer',
        entityId: created._id,
      },
      session
    );

    return created;
  });

  const populated = await StockTransfer.findById(transfer._id)
    .populate('product', 'name sku unit')
    .populate('fromWarehouse', 'name code')
    .populate('toWarehouse', 'name code')
    .populate('initiatedBy', 'name');

  sendResponse(res, 201, {
    message: 'Stock transferred successfully',
    data: populated,
  });
});

const getTransferHistory = asyncHandler(async (req, res) => {
  const { page = 1, limit = 15 } = req.query;
  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [transfers, total] = await Promise.all([
    StockTransfer.find()
      .populate('product', 'name sku unit')
      .populate('fromWarehouse', 'name code')
      .populate('toWarehouse', 'name code')
      .populate('initiatedBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    StockTransfer.countDocuments(),
  ]);

  sendResponse(res, 200, {
    data: transfers,
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  });
});

module.exports = {
  getWarehouses,
  getWarehouseById,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
  transferStock,
  getTransferHistory,
};
