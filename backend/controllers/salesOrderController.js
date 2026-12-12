const SalesOrder = require('../models/SalesOrder');
const Product = require('../models/Product');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { adjustWarehouseStock } = require('../services/inventoryService');
const { recalculateForecasts } = require('../services/forecastService');
const { logActivity } = require('../services/activityService');
const { generateCode } = require('../utils/numberGenerator');
const { runWithTransaction } = require('../utils/transaction');

const buildOrderItemsAndTotals = async (items, taxRate = 0.08, session = null) => {
  const productIds = items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: productIds } }).session(session || null);
  const productMap = new Map(products.map((p) => [String(p._id), p]));

  const normalized = items.map((item) => {
    const prod = productMap.get(String(item.product));
    if (!prod) {
      throw new AppError(`Product ${item.product} does not exist.`, 404);
    }
    const qty = Number(item.quantity);
    const price = item.unitPrice !== undefined ? Number(item.unitPrice) : prod.unitPrice;
    return {
      product: prod._id,
      quantity: qty,
      unitPrice: price,
      lineTotal: Math.round(qty * price * 100) / 100,
    };
  });

  const subtotal = Math.round(normalized.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
  const taxAmount = Math.round(subtotal * taxRate * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;
  return { normalized, subtotal, taxAmount, totalAmount };
};

const getSalesOrders = asyncHandler(async (req, res) => {
  const { search = '', status = '', warehouse = '', page = 1, limit = 15 } = req.query;
  const query = {};
  if (status) query.status = status;
  if (warehouse) query.warehouse = warehouse;
  if (search) {
    query.$or = [
      { orderNumber: { $regex: search, $options: 'i' } },
      { customerName: { $regex: search, $options: 'i' } },
      { customerEmail: { $regex: search, $options: 'i' } },
    ];
  }

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [orders, total] = await Promise.all([
    SalesOrder.find(query)
      .populate('warehouse', 'name code')
      .populate('items.product', 'name sku unit')
      .populate('createdBy', 'name')
      .sort({ orderDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    SalesOrder.countDocuments(query),
  ]);

  sendResponse(res, 200, {
    data: orders,
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  });
});

const getSalesOrderById = asyncHandler(async (req, res) => {
  const order = await SalesOrder.findById(req.params.id)
    .populate('warehouse', 'name code location')
    .populate('items.product', 'name sku unit category unitPrice')
    .populate('createdBy', 'name email');

  if (!order) throw new AppError('Sales order not found', 404);
  sendResponse(res, 200, { data: order });
});

const createSalesOrder = asyncHandler(async (req, res) => {
  const {
    customerName,
    customerEmail = '',
    customerPhone = '',
    shippingAddress = '',
    warehouse,
    items,
    status = 'Confirmed',
    orderDate,
    notes = '',
  } = req.body;

  const shouldDeduct = status !== 'Draft' && status !== 'Cancelled';

  const createdOrder = await runWithTransaction(async (session) => {
    const { normalized, subtotal, taxAmount, totalAmount } = await buildOrderItemsAndTotals(
      items,
      0.08,
      session
    );

    const orderNumber = generateCode('SO');

    const [order] = await SalesOrder.create(
      [
        {
          orderNumber,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          warehouse,
          items: normalized,
          status,
          orderDate: orderDate ? new Date(orderDate) : new Date(),
          subtotal,
          taxAmount,
          totalAmount,
          stockDeducted: shouldDeduct,
          notes,
          createdBy: req.user._id,
        },
      ],
      { session: session || undefined }
    );

    if (shouldDeduct) {
      for (const item of normalized) {
        await adjustWarehouseStock({
          productId: item.product,
          warehouseId: warehouse,
          delta: -item.quantity,
          movementType: 'SALE',
          reason: `Fulfillment for Sales Order ${orderNumber}`,
          referenceType: 'SalesOrder',
          referenceId: order._id,
          referenceNumber: orderNumber,
          userId: req.user._id,
          session,
        });
      }
    }

    await logActivity(
      {
        user: req.user._id,
        userName: req.user.name,
        action: 'CREATE_SALES_ORDER',
        module: 'SalesOrders',
        description: `Created Sales Order ${orderNumber} for ${customerName} ($${totalAmount.toFixed(2)})`,
        entityType: 'SalesOrder',
        entityId: order._id,
      },
      session
    );

    return order;
  });

  // Refresh forecasts for products in this order when confirmed
  if (shouldDeduct) {
    const productIds = createdOrder.items.map((i) => i.product);
    recalculateForecasts(productIds).catch((err) =>
      console.error('Background forecast update failed:', err.message)
    );
  }

  const populated = await SalesOrder.findById(createdOrder._id)
    .populate('warehouse', 'name code')
    .populate('items.product', 'name sku unit');

  sendResponse(res, 201, { message: 'Sales order created successfully', data: populated });
});

const updateSalesOrder = asyncHandler(async (req, res) => {
  const { customerName, customerEmail, customerPhone, shippingAddress, notes, status } = req.body;

  const updated = await runWithTransaction(async (session) => {
    const order = await SalesOrder.findById(req.params.id).session(session || null);
    if (!order) throw new AppError('Sales order not found', 404);

    if (order.status === 'Cancelled') {
      throw new AppError('Cancelled sales orders cannot be modified.', 400);
    }

    if (customerName !== undefined) order.customerName = customerName;
    if (customerEmail !== undefined) order.customerEmail = customerEmail;
    if (customerPhone !== undefined) order.customerPhone = customerPhone;
    if (shippingAddress !== undefined) order.shippingAddress = shippingAddress;
    if (notes !== undefined) order.notes = notes;

    if (status && status !== order.status) {
      if (status === 'Cancelled' && order.stockDeducted) {
        // Restore deducted stock on cancellation
        for (const item of order.items) {
          await adjustWarehouseStock({
            productId: item.product,
            warehouseId: order.warehouse,
            delta: item.quantity,
            movementType: 'RETURN',
            reason: `Stock restored due to cancellation of ${order.orderNumber}`,
            referenceType: 'SalesOrder',
            referenceId: order._id,
            referenceNumber: order.orderNumber,
            userId: req.user._id,
            session,
          });
        }
        order.stockDeducted = false;
      } else if (status !== 'Draft' && status !== 'Cancelled' && !order.stockDeducted) {
        // Confirming a Draft order deducts inventory
        for (const item of order.items) {
          await adjustWarehouseStock({
            productId: item.product,
            warehouseId: order.warehouse,
            delta: -item.quantity,
            movementType: 'SALE',
            reason: `Fulfillment for Sales Order ${order.orderNumber}`,
            referenceType: 'SalesOrder',
            referenceId: order._id,
            referenceNumber: order.orderNumber,
            userId: req.user._id,
            session,
          });
        }
        order.stockDeducted = true;
      }
      order.status = status;
    }

    await order.save({ session: session || undefined });

    await logActivity(
      {
        user: req.user._id,
        userName: req.user.name,
        action: 'UPDATE_SALES_ORDER',
        module: 'SalesOrders',
        description: `Updated Sales Order ${order.orderNumber} (status: ${order.status})`,
        entityType: 'SalesOrder',
        entityId: order._id,
      },
      session
    );

    return order;
  });

  // Update forecasts on status change
  const productIds = updated.items.map((i) => i.product);
  recalculateForecasts(productIds).catch((err) =>
    console.error('Background forecast update failed:', err.message)
  );

  sendResponse(res, 200, { message: 'Sales order updated successfully', data: updated });
});

const deleteSalesOrder = asyncHandler(async (req, res) => {
  const order = await SalesOrder.findById(req.params.id);
  if (!order) throw new AppError('Sales order not found', 404);

  if (!['Draft', 'Cancelled'].includes(order.status)) {
    throw new AppError('Only Draft or Cancelled sales orders can be deleted. Cancel the order first.', 400);
  }

  await SalesOrder.findByIdAndDelete(req.params.id);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'DELETE_SALES_ORDER',
    module: 'SalesOrders',
    description: `Deleted Sales Order ${order.orderNumber}`,
    entityType: 'SalesOrder',
    entityId: order._id,
  });

  sendResponse(res, 200, { message: 'Sales order deleted successfully' });
});

module.exports = {
  getSalesOrders,
  getSalesOrderById,
  createSalesOrder,
  updateSalesOrder,
  deleteSalesOrder,
};
