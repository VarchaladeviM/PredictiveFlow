const PurchaseOrder = require('../models/PurchaseOrder');
const Supplier = require('../models/Supplier');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { adjustWarehouseStock } = require('../services/inventoryService');
const { createNotification } = require('../services/notificationService');
const { logActivity } = require('../services/activityService');
const { generateCode } = require('../utils/numberGenerator');
const { runWithTransaction } = require('../utils/transaction');

const computeTotals = (items, taxAmount = 0, shippingCost = 0) => {
  const normalizedItems = items.map((item) => {
    const qty = Number(item.quantityOrdered);
    const cost = Number(item.unitCost);
    return {
      product: item.product,
      quantityOrdered: qty,
      quantityReceived: Number(item.quantityReceived || 0),
      unitCost: cost,
      lineTotal: Math.round(qty * cost * 100) / 100,
    };
  });
  const subtotal = Math.round(normalizedItems.reduce((s, i) => s + i.lineTotal, 0) * 100) / 100;
  const tax = Number(taxAmount || 0);
  const shipping = Number(shippingCost || 0);
  const totalAmount = Math.round((subtotal + tax + shipping) * 100) / 100;
  return { normalizedItems, subtotal, taxAmount: tax, shippingCost: shipping, totalAmount };
};

const getPurchaseOrders = asyncHandler(async (req, res) => {
  const { search = '', status = '', supplier = '', page = 1, limit = 15 } = req.query;
  const query = {};
  if (status) query.status = status;
  if (supplier) query.supplier = supplier;
  if (search) {
    query.poNumber = { $regex: search, $options: 'i' };
  }

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [orders, total] = await Promise.all([
    PurchaseOrder.find(query)
      .populate('supplier', 'name code reliabilityScore')
      .populate('warehouse', 'name code')
      .populate('items.product', 'name sku unit')
      .populate('createdBy', 'name')
      .populate('approvedBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    PurchaseOrder.countDocuments(query),
  ]);

  sendResponse(res, 200, {
    data: orders,
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  });
});

const getPurchaseOrderById = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id)
    .populate('supplier', 'name code email phone averageLeadTimeDays reliabilityScore')
    .populate('warehouse', 'name code location')
    .populate('items.product', 'name sku unit unitPrice')
    .populate('createdBy', 'name email')
    .populate('approvedBy', 'name email')
    .populate('receivingHistory.receivedBy', 'name');

  if (!po) throw new AppError('Purchase order not found', 404);
  sendResponse(res, 200, { data: po });
});

const createPurchaseOrder = asyncHandler(async (req, res) => {
  const { supplier, warehouse, items, expectedDeliveryDate, taxAmount, shippingCost, notes } = req.body;
  const totals = computeTotals(items, taxAmount, shippingCost);

  const po = await PurchaseOrder.create({
    poNumber: generateCode('PO'),
    supplier,
    warehouse,
    items: totals.normalizedItems,
    status: 'Pending',
    orderDate: new Date(),
    expectedDeliveryDate,
    subtotal: totals.subtotal,
    taxAmount: totals.taxAmount,
    shippingCost: totals.shippingCost,
    totalAmount: totals.totalAmount,
    notes: notes || '',
    createdBy: req.user._id,
  });

  await createNotification({
    type: 'PO_UPDATE',
    severity: 'info',
    title: `New Purchase Order: ${po.poNumber}`,
    message: `Purchase Order ${po.poNumber} ($${po.totalAmount.toFixed(2)}) created and awaiting approval.`,
    relatedEntity: { kind: 'PurchaseOrder', id: po._id },
    targetRoles: ['Admin', 'Manager'],
  });

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'CREATE_PO',
    module: 'PurchaseOrders',
    description: `Created Purchase Order ${po.poNumber} totaling $${po.totalAmount.toFixed(2)}`,
    entityType: 'PurchaseOrder',
    entityId: po._id,
  });

  const populated = await PurchaseOrder.findById(po._id)
    .populate('supplier', 'name code')
    .populate('warehouse', 'name code')
    .populate('items.product', 'name sku unit');

  sendResponse(res, 201, { message: 'Purchase order created successfully', data: populated });
});

const updatePurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new AppError('Purchase order not found', 404);

  if (!['Pending', 'Approved'].includes(po.status)) {
    throw new AppError(`Cannot edit a purchase order in "${po.status}" status.`, 400);
  }

  const { supplier, warehouse, items, expectedDeliveryDate, taxAmount, shippingCost, notes } = req.body;
  if (supplier) po.supplier = supplier;
  if (warehouse) po.warehouse = warehouse;
  if (expectedDeliveryDate) po.expectedDeliveryDate = expectedDeliveryDate;
  if (notes !== undefined) po.notes = notes;

  if (Array.isArray(items) && items.length > 0) {
    const totals = computeTotals(items, taxAmount ?? po.taxAmount, shippingCost ?? po.shippingCost);
    po.items = totals.normalizedItems;
    po.subtotal = totals.subtotal;
    po.taxAmount = totals.taxAmount;
    po.shippingCost = totals.shippingCost;
    po.totalAmount = totals.totalAmount;
  }

  await po.save();

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'UPDATE_PO',
    module: 'PurchaseOrders',
    description: `Updated Purchase Order ${po.poNumber}`,
    entityType: 'PurchaseOrder',
    entityId: po._id,
  });

  sendResponse(res, 200, { message: 'Purchase order updated successfully', data: po });
});

const updatePurchaseOrderStatus = asyncHandler(async (req, res) => {
  const { status, notes } = req.body;
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new AppError('Purchase order not found', 404);

  const allowedTransitions = {
    Pending: ['Approved', 'Cancelled'],
    Approved: ['Ordered', 'Cancelled'],
    Ordered: ['Cancelled'],
    'Partially Received': ['Cancelled'],
  };

  const validNext = allowedTransitions[po.status] || [];
  if (!validNext.includes(status)) {
    throw new AppError(`Invalid status transition from "${po.status}" to "${status}".`, 400);
  }

  po.status = status;
  if (status === 'Approved') {
    po.approvedBy = req.user._id;
    po.approvedAt = new Date();
  }
  if (notes) {
    po.notes = po.notes ? `${po.notes}\n${notes}` : notes;
  }

  await po.save();

  await createNotification({
    type: 'PO_UPDATE',
    severity: status === 'Cancelled' ? 'warning' : 'info',
    title: `PO ${po.poNumber} ${status}`,
    message: `Purchase Order ${po.poNumber} status changed to ${status} by ${req.user.name}.`,
    relatedEntity: { kind: 'PurchaseOrder', id: po._id },
  });

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: `PO_${status.toUpperCase()}`,
    module: 'PurchaseOrders',
    description: `Changed PO ${po.poNumber} status to ${status}`,
    entityType: 'PurchaseOrder',
    entityId: po._id,
  });

  sendResponse(res, 200, { message: `Purchase order marked as ${status}`, data: po });
});

const receivePurchaseOrder = asyncHandler(async (req, res) => {
  const { receivedItems, notes = '' } = req.body;
  if (!Array.isArray(receivedItems) || receivedItems.length === 0) {
    throw new AppError('Please specify quantities to receive.', 400);
  }

  const updatedPO = await runWithTransaction(async (session) => {
    const po = await PurchaseOrder.findById(req.params.id).session(session || null);
    if (!po) throw new AppError('Purchase order not found', 404);

    if (!['Approved', 'Ordered', 'Partially Received'].includes(po.status)) {
      throw new AppError(
        `Only Approved, Ordered, or Partially Received purchase orders can record receipts (current: ${po.status}).`,
        400
      );
    }

    const receiptLogItems = [];

    for (const entry of receivedItems) {
      const qtyToReceive = Number(entry.quantity || 0);
      if (qtyToReceive <= 0) continue;

      const lineItem = po.items.find((i) => String(i.product) === String(entry.product));
      if (!lineItem) {
        throw new AppError(`Product ${entry.product} is not part of this purchase order.`, 400);
      }

      const remaining = lineItem.quantityOrdered - lineItem.quantityReceived;
      if (qtyToReceive > remaining) {
        throw new AppError(
          `Cannot receive ${qtyToReceive} units; only ${remaining} units remain open on this line item.`,
          400
        );
      }

      lineItem.quantityReceived += qtyToReceive;
      receiptLogItems.push({ product: lineItem.product, quantity: qtyToReceive });

      await adjustWarehouseStock({
        productId: lineItem.product,
        warehouseId: po.warehouse,
        delta: qtyToReceive,
        movementType: 'PURCHASE_RECEIPT',
        reason: `Received from Purchase Order ${po.poNumber}`,
        referenceType: 'PurchaseOrder',
        referenceId: po._id,
        referenceNumber: po.poNumber,
        userId: req.user._id,
        session,
      });
    }

    if (receiptLogItems.length === 0) {
      throw new AppError('At least one line item must have a received quantity greater than 0.', 400);
    }

    const allReceived = po.items.every((i) => i.quantityReceived >= i.quantityOrdered);
    po.status = allReceived ? 'Received' : 'Partially Received';
    if (allReceived) {
      po.actualDeliveryDate = new Date();
    }

    po.receivingHistory.push({
      receivedAt: new Date(),
      receivedBy: req.user._id,
      notes,
      items: receiptLogItems,
    });

    await po.save({ session: session || undefined });

    // Update supplier reliability metrics when fully received
    if (allReceived) {
      const supplier = await Supplier.findById(po.supplier).session(session || null);
      if (supplier) {
        const isOnTime = po.actualDeliveryDate <= po.expectedDeliveryDate;
        supplier.totalOrdersDelivered += 1;
        if (isOnTime) supplier.onTimeDeliveries += 1;
        else supplier.delayedDeliveries += 1;

        supplier.onTimeDeliveryRate = Math.round(
          (supplier.onTimeDeliveries / supplier.totalOrdersDelivered) * 100
        );
        supplier.reliabilityScore = Math.max(
          40,
          Math.min(100, Math.round(supplier.onTimeDeliveryRate * 0.8 + 20))
        );
        await supplier.save({ session: session || undefined });

        if (!isOnTime) {
          await createNotification(
            {
              type: 'SUPPLIER_DELAY',
              severity: 'warning',
              title: `Late Delivery Recorded: ${supplier.name}`,
              message: `PO ${po.poNumber} arrived after expected date. ${supplier.name} on-time rate is now ${supplier.onTimeDeliveryRate}%.`,
              relatedEntity: { kind: 'Supplier', id: supplier._id },
            },
            session
          );
        }
      }
    }

    await createNotification(
      {
        type: 'PO_UPDATE',
        severity: 'info',
        title: `PO ${po.poNumber} ${po.status}`,
        message: `Inventory updated from receipt on PO ${po.poNumber} (${po.status}).`,
        relatedEntity: { kind: 'PurchaseOrder', id: po._id },
      },
      session
    );

    await logActivity(
      {
        user: req.user._id,
        userName: req.user.name,
        action: 'RECEIVE_PO',
        module: 'PurchaseOrders',
        description: `Recorded stock receipt for PO ${po.poNumber} (${po.status})`,
        entityType: 'PurchaseOrder',
        entityId: po._id,
      },
      session
    );

    return po;
  });

  const populated = await PurchaseOrder.findById(updatedPO._id)
    .populate('supplier', 'name code')
    .populate('warehouse', 'name code')
    .populate('items.product', 'name sku unit');

  sendResponse(res, 200, { message: 'Purchase order receipt recorded successfully', data: populated });
});

const deletePurchaseOrder = asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw new AppError('Purchase order not found', 404);

  if (!['Pending', 'Cancelled'].includes(po.status)) {
    throw new AppError('Only Pending or Cancelled purchase orders can be deleted.', 400);
  }

  await PurchaseOrder.findByIdAndDelete(req.params.id);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'DELETE_PO',
    module: 'PurchaseOrders',
    description: `Deleted Purchase Order ${po.poNumber}`,
    entityType: 'PurchaseOrder',
    entityId: po._id,
  });

  sendResponse(res, 200, { message: 'Purchase order deleted successfully' });
});

module.exports = {
  getPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  updatePurchaseOrderStatus,
  receivePurchaseOrder,
  deletePurchaseOrder,
};
