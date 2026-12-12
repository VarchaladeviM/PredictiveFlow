const Inventory = require('../models/Inventory');
const StockMovement = require('../models/StockMovement');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { adjustWarehouseStock } = require('../services/inventoryService');
const { logActivity } = require('../services/activityService');
const { runWithTransaction } = require('../utils/transaction');

const getInventory = asyncHandler(async (req, res) => {
  const { search = '', warehouse = '', stockStatus = '', page = 1, limit = 15 } = req.query;

  const invQuery = {};
  if (warehouse) invQuery.warehouse = warehouse;

  const allItems = await Inventory.find(invQuery)
    .populate('product', 'name sku category unitPrice reorderLevel optimalStockLevel unit status')
    .populate('warehouse', 'name code location')
    .populate('lastUpdatedBy', 'name')
    .sort({ updatedAt: -1 })
    .lean();

  let filtered = allItems.filter((item) => item.product && item.warehouse);

  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (i) =>
        i.product.name.toLowerCase().includes(q) ||
        i.product.sku.toLowerCase().includes(q) ||
        i.warehouse.name.toLowerCase().includes(q) ||
        (i.binLocation || '').toLowerCase().includes(q)
    );
  }

  if (stockStatus === 'out') {
    filtered = filtered.filter((i) => i.quantity === 0);
  } else if (stockStatus === 'low') {
    filtered = filtered.filter((i) => i.quantity > 0 && i.quantity <= i.product.reorderLevel);
  } else if (stockStatus === 'healthy') {
    filtered = filtered.filter((i) => i.quantity > i.product.reorderLevel);
  }

  const total = filtered.length;
  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const start = (pageNum - 1) * limitNum;
  const paginated = filtered.slice(start, start + limitNum).map((item) => {
    let status = 'In Stock';
    if (item.quantity === 0) status = 'Out of Stock';
    else if (item.quantity <= item.product.reorderLevel) status = 'Low Stock';
    const stockValue = Math.round(item.quantity * item.product.unitPrice * 100) / 100;
    return { ...item, status, stockValue };
  });

  const summary = {
    totalRecords: allItems.length,
    totalUnits: allItems.reduce((s, i) => s + i.quantity, 0),
    totalValue: Math.round(
      allItems.reduce((s, i) => s + i.quantity * (i.product?.unitPrice || 0), 0) * 100
    ) / 100,
    lowStockCount: allItems.filter(
      (i) => i.product && i.quantity > 0 && i.quantity <= i.product.reorderLevel
    ).length,
    outOfStockCount: allItems.filter((i) => i.quantity === 0).length,
  };

  sendResponse(res, 200, {
    data: paginated,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      summary,
    },
  });
});

const adjustStock = asyncHandler(async (req, res) => {
  const { product, warehouse, type, quantity, reason, binLocation } = req.body;

  const qtyNum = Number(quantity);
  if (Number.isNaN(qtyNum) || qtyNum < 0) {
    throw new AppError('Quantity must be a non-negative number.', 400);
  }

  const result = await runWithTransaction(async (session) => {
    const params = {
      productId: product,
      warehouseId: warehouse,
      movementType: type,
      reason,
      referenceType: 'Manual',
      binLocation: binLocation || null,
      userId: req.user._id,
      session,
    };

    if (type === 'IN') {
      if (qtyNum <= 0) throw new AppError('Quantity to add must be greater than 0.', 400);
      params.delta = qtyNum;
    } else if (type === 'OUT') {
      if (qtyNum <= 0) throw new AppError('Quantity to remove must be greater than 0.', 400);
      params.delta = -qtyNum;
    } else {
      params.setAbsoluteQuantity = qtyNum;
    }

    const resData = await adjustWarehouseStock(params);

    await logActivity(
      {
        user: req.user._id,
        userName: req.user.name,
        action: `STOCK_${type}`,
        module: 'Inventory',
        description: `${type} adjustment for ${resData.product.name} in ${resData.warehouse.name}: ${resData.previousQuantity} -> ${resData.newQuantity} (${reason})`,
        entityType: 'Inventory',
        entityId: resData.inventory._id,
      },
      session
    );

    return resData;
  });

  sendResponse(res, 200, {
    message: 'Inventory adjusted successfully',
    data: result.inventory,
  });
});

const getStockMovements = asyncHandler(async (req, res) => {
  const { product = '', warehouse = '', type = '', page = 1, limit = 20 } = req.query;
  const query = {};
  if (product) query.product = product;
  if (warehouse) query.warehouse = warehouse;
  if (type) query.type = type;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [movements, total] = await Promise.all([
    StockMovement.find(query)
      .populate('product', 'name sku unit')
      .populate('warehouse', 'name code')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    StockMovement.countDocuments(query),
  ]);

  sendResponse(res, 200, {
    data: movements,
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  });
});

module.exports = {
  getInventory,
  adjustStock,
  getStockMovements,
};
