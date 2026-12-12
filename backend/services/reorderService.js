const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Forecast = require('../models/Forecast');
const PurchaseOrder = require('../models/PurchaseOrder');
const Supplier = require('../models/Supplier');
const Warehouse = require('../models/Warehouse');

/**
 * Generates smart replenishment recommendations considering:
 * - Current available stock across warehouses
 * - Incoming open Purchase Orders
 * - Configured reorder level and optimal stock target
 * - 30-day forecasted demand + lead-time safety buffer
 * - Best-performing eligible supplier
 */
const generateReorderRecommendations = async () => {
  const [products, inventories, forecasts, openPOs, suppliers, warehouses] = await Promise.all([
    Product.find({ status: 'Active' })
      .populate('preferredSupplier', 'name code reliabilityScore onTimeDeliveryRate averageLeadTimeDays status')
      .lean(),
    Inventory.find().lean(),
    Forecast.find().lean(),
    PurchaseOrder.find({ status: { $in: ['Pending', 'Approved', 'Ordered', 'Partially Received'] } }).lean(),
    Supplier.find({ status: 'Active' }).sort({ reliabilityScore: -1, onTimeDeliveryRate: -1 }).lean(),
    Warehouse.find({ status: 'Active' }).sort({ createdAt: 1 }).lean(),
  ]);

  const stockByProduct = new Map();
  const warehouseStockByProduct = new Map();

  for (const inv of inventories) {
    const pid = String(inv.product);
    stockByProduct.set(pid, (stockByProduct.get(pid) || 0) + inv.quantity);
    if (!warehouseStockByProduct.has(pid)) warehouseStockByProduct.set(pid, []);
    warehouseStockByProduct.get(pid).push(inv);
  }

  const incomingByProduct = new Map();
  for (const po of openPOs) {
    for (const item of po.items) {
      const pid = String(item.product);
      const remaining = Math.max(0, item.quantityOrdered - (item.quantityReceived || 0));
      incomingByProduct.set(pid, (incomingByProduct.get(pid) || 0) + remaining);
    }
  }

  const forecastByProduct = new Map();
  for (const f of forecasts) {
    forecastByProduct.set(String(f.product), f);
  }

  const defaultWarehouse = warehouses[0] || null;
  const recommendations = [];

  for (const product of products) {
    const pid = String(product._id);
    const currentStock = stockByProduct.get(pid) || 0;
    const incomingStock = incomingByProduct.get(pid) || 0;
    const effectiveStock = currentStock + incomingStock;

    const forecast = forecastByProduct.get(pid);
    const forecast30d = forecast?.predictions?.next30Days || 0;
    const avgDaily = forecast?.metrics?.avgDailyDemand || 0;

    // Pick best supplier: preferred if active & reliable, otherwise best category match or top overall active supplier
    let recommendedSupplier = null;
    if (product.preferredSupplier && product.preferredSupplier.status === 'Active') {
      recommendedSupplier = product.preferredSupplier;
    }
    if (!recommendedSupplier) {
      recommendedSupplier =
        suppliers.find((s) =>
          (s.categories || []).some((c) => c.toLowerCase() === product.category.toLowerCase())
        ) ||
        suppliers[0] ||
        null;
    }

    const leadTime = recommendedSupplier?.averageLeadTimeDays || product.leadTimeDays || 7;
    const safetyBuffer = Math.ceil(avgDaily * leadTime * 0.5);
    const targetDemandLevel = Math.max(
      product.optimalStockLevel || product.reorderLevel * 3,
      forecast30d + safetyBuffer
    );

    const needsReorder =
      effectiveStock <= product.reorderLevel ||
      (forecast30d > 0 && effectiveStock < forecast30d * 0.65);

    if (!needsReorder) continue;

    const suggestedQuantity = Math.max(10, Math.ceil(targetDemandLevel - effectiveStock));
    const unitCost = product.costPrice > 0 ? product.costPrice : Math.round(product.unitPrice * 0.65 * 100) / 100;
    const estimatedCost = Math.round(suggestedQuantity * unitCost * 100) / 100;

    let urgency = 'Medium';
    if (currentStock === 0) urgency = 'Critical';
    else if (currentStock <= product.reorderLevel * 0.5) urgency = 'High';
    else if (effectiveStock <= product.reorderLevel) urgency = 'High';

    const invRecords = warehouseStockByProduct.get(pid) || [];
    let targetWarehouseId = defaultWarehouse?._id || null;
    let targetWarehouseName = defaultWarehouse?.name || 'Main Warehouse';
    if (invRecords.length > 0) {
      // Pick warehouse with lowest stock for replenishment
      invRecords.sort((a, b) => a.quantity - b.quantity);
      const matchedWh = warehouses.find((w) => String(w._id) === String(invRecords[0].warehouse));
      if (matchedWh) {
        targetWarehouseId = matchedWh._id;
        targetWarehouseName = matchedWh.name;
      }
    }

    const daysOfCover = avgDaily > 0 ? Math.round((currentStock / avgDaily) * 10) / 10 : null;

    recommendations.push({
      product: {
        _id: product._id,
        name: product.name,
        sku: product.sku,
        category: product.category,
        unit: product.unit,
        unitPrice: product.unitPrice,
        costPrice: unitCost,
        reorderLevel: product.reorderLevel,
        optimalStockLevel: product.optimalStockLevel,
      },
      currentStock,
      incomingStock,
      effectiveStock,
      forecasted30DayDemand: forecast30d,
      avgDailyDemand: avgDaily,
      isLimitedData: forecast ? forecast.isLimitedData : true,
      daysOfCover,
      suggestedQuantity,
      unitCost,
      estimatedCost,
      urgency,
      recommendedSupplier: recommendedSupplier
        ? {
            _id: recommendedSupplier._id,
            name: recommendedSupplier.name,
            code: recommendedSupplier.code,
            reliabilityScore: recommendedSupplier.reliabilityScore,
            onTimeDeliveryRate: recommendedSupplier.onTimeDeliveryRate,
            averageLeadTimeDays: recommendedSupplier.averageLeadTimeDays,
          }
        : null,
      targetWarehouse: targetWarehouseId
        ? { _id: targetWarehouseId, name: targetWarehouseName }
        : null,
      reason:
        currentStock === 0
          ? `Out of stock. Forecasted 30-day demand is ${forecast30d} units.`
          : `Effective stock (${effectiveStock}) is below reorder threshold (${product.reorderLevel}) vs ${forecast30d} forecasted 30-day demand.`,
    });
  }

  const urgencyOrder = { Critical: 3, High: 2, Medium: 1 };
  recommendations.sort((a, b) => urgencyOrder[b.urgency] - urgencyOrder[a.urgency]);

  return recommendations;
};

module.exports = { generateReorderRecommendations };
