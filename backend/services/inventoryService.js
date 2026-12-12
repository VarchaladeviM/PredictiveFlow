const Inventory = require('../models/Inventory');
const StockMovement = require('../models/StockMovement');
const Product = require('../models/Product');
const Warehouse = require('../models/Warehouse');
const AppError = require('../utils/AppError');
const { checkProductStockThresholds } = require('./notificationService');

/**
 * Adjusts inventory for a product in a warehouse safely and records a StockMovement audit entry.
 * delta > 0 adds stock; delta < 0 deducts stock (guarded against going negative).
 */
const adjustWarehouseStock = async ({
  productId,
  warehouseId,
  delta,
  setAbsoluteQuantity = null,
  movementType,
  reason,
  referenceType = 'Manual',
  referenceId = null,
  referenceNumber = '',
  binLocation = null,
  userId,
  session = null,
}) => {
  const product = await Product.findById(productId).session(session || null);
  if (!product) {
    throw new AppError('Product not found.', 404);
  }
  const warehouse = await Warehouse.findById(warehouseId).session(session || null);
  if (!warehouse) {
    throw new AppError('Warehouse not found.', 404);
  }

  let inventory = await Inventory.findOne({
    product: productId,
    warehouse: warehouseId,
  }).session(session || null);

  if (!inventory) {
    if (setAbsoluteQuantity === null && delta < 0) {
      throw new AppError(
        `Insufficient stock for ${product.name} (${product.sku}) in ${warehouse.name}. Available: 0, Requested: ${Math.abs(delta)}.`,
        400
      );
    }
    inventory = new Inventory({
      product: productId,
      warehouse: warehouseId,
      quantity: 0,
      binLocation: binLocation || 'A-01',
    });
    await inventory.save({ session: session || undefined });
  }

  const previousQuantity = inventory.quantity;
  let newQuantity;
  let quantityChange;

  if (setAbsoluteQuantity !== null && setAbsoluteQuantity !== undefined) {
    if (setAbsoluteQuantity < 0) {
      throw new AppError('Inventory quantity cannot be negative.', 400);
    }
    newQuantity = Number(setAbsoluteQuantity);
    quantityChange = newQuantity - previousQuantity;
  } else {
    quantityChange = Number(delta);
    newQuantity = previousQuantity + quantityChange;
  }

  if (newQuantity < 0) {
    throw new AppError(
      `Insufficient stock for ${product.name} (${product.sku}) in ${warehouse.name}. Available: ${previousQuantity}, Required: ${Math.abs(quantityChange)}.`,
      400
    );
  }

  // Atomic conditional update to prevent race-condition negative stock
  const filter =
    quantityChange < 0
      ? { _id: inventory._id, quantity: { $gte: Math.abs(quantityChange) } }
      : { _id: inventory._id };

  const updateFields = {
    $set: {
      quantity: newQuantity,
      lastUpdatedBy: userId,
      ...(binLocation ? { binLocation } : {}),
      ...(quantityChange > 0 ? { lastRestockedAt: new Date() } : {}),
    },
  };

  const updated = await Inventory.findOneAndUpdate(filter, updateFields, {
    new: true,
    session: session || undefined,
  });

  if (!updated) {
    throw new AppError(
      `Concurrent stock update conflict for ${product.name} in ${warehouse.name}. Please retry.`,
      409
    );
  }

  const movementDoc = {
    product: productId,
    warehouse: warehouseId,
    type: movementType,
    quantityChange,
    previousQuantity,
    newQuantity,
    reason,
    referenceType,
    referenceId,
    referenceNumber,
    performedBy: userId,
  };

  if (session) {
    await StockMovement.create([movementDoc], { session });
  } else {
    await StockMovement.create(movementDoc);
  }

  await checkProductStockThresholds(productId, session);

  return { inventory: updated, previousQuantity, newQuantity, quantityChange, product, warehouse };
};

module.exports = { adjustWarehouseStock };
