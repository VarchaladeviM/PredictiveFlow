const Notification = require('../models/Notification');
const Inventory = require('../models/Inventory');
const Product = require('../models/Product');

const createNotification = async (
  { type, severity = 'info', title, message, relatedEntity = null, targetRoles = ['Admin', 'Manager', 'Staff'] },
  session = null
) => {
  // Prevent flooding identical unread alerts within the last 12 hours
  if (relatedEntity?.id) {
    const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
    const existing = await Notification.findOne({
      type,
      'relatedEntity.id': relatedEntity.id,
      isRead: false,
      createdAt: { $gte: twelveHoursAgo },
    }).session(session || null);

    if (existing) {
      existing.message = message;
      existing.severity = severity;
      existing.title = title;
      await existing.save({ session: session || undefined });
      return existing;
    }
  }

  const payload = {
    type,
    severity,
    title,
    message,
    relatedEntity: relatedEntity || { kind: '', id: null },
    targetRoles,
  };

  if (session) {
    const [created] = await Notification.create([payload], { session });
    return created;
  }
  return Notification.create(payload);
};

/**
 * Evaluates total stock for a product across all warehouses and generates
 * LOW_STOCK or OUT_OF_STOCK notifications when thresholds are breached.
 */
const checkProductStockThresholds = async (productId, session = null) => {
  const product = await Product.findById(productId).session(session || null);
  if (!product || product.status !== 'Active') return;

  const inventories = await Inventory.find({ product: productId }).session(session || null);
  const totalQuantity = inventories.reduce((sum, inv) => sum + inv.quantity, 0);

  if (totalQuantity === 0) {
    await createNotification(
      {
        type: 'OUT_OF_STOCK',
        severity: 'critical',
        title: `Out of Stock: ${product.name}`,
        message: `${product.name} (${product.sku}) has 0 units remaining across all warehouses. Immediate replenishment required.`,
        relatedEntity: { kind: 'Product', id: product._id },
        targetRoles: ['Admin', 'Manager', 'Staff'],
      },
      session
    );
  } else if (totalQuantity <= product.reorderLevel) {
    await createNotification(
      {
        type: 'LOW_STOCK',
        severity: 'warning',
        title: `Low Stock Alert: ${product.name}`,
        message: `${product.name} (${product.sku}) is at ${totalQuantity} ${product.unit}, below or equal to reorder level (${product.reorderLevel}).`,
        relatedEntity: { kind: 'Product', id: product._id },
        targetRoles: ['Admin', 'Manager', 'Staff'],
      },
      session
    );
  }
};

module.exports = {
  createNotification,
  checkProductStockThresholds,
};
