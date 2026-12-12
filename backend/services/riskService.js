const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Forecast = require('../models/Forecast');
const PurchaseOrder = require('../models/PurchaseOrder');
const Supplier = require('../models/Supplier');

const SEVERITY_RANK = { Critical: 4, High: 3, Medium: 2, Low: 1 };

/**
 * Analyzes inventory, demand forecasts, sales velocity spikes, and open purchase orders
 * to produce explainable supply-chain risk items.
 */
const analyzeSupplyChainRisks = async () => {
  const [products, inventories, forecasts, openPOs, suppliers] = await Promise.all([
    Product.find({ status: 'Active' }).populate('preferredSupplier', 'name reliabilityScore onTimeDeliveryRate averageLeadTimeDays').lean(),
    Inventory.find().lean(),
    Forecast.find().lean(),
    PurchaseOrder.find({ status: { $in: ['Pending', 'Approved', 'Ordered', 'Partially Received'] } })
      .populate('supplier', 'name reliabilityScore onTimeDeliveryRate')
      .lean(),
    Supplier.find({ status: 'Active' }).lean(),
  ]);

  const stockMap = new Map();
  for (const inv of inventories) {
    const key = String(inv.product);
    stockMap.set(key, (stockMap.get(key) || 0) + inv.quantity);
  }

  const forecastMap = new Map();
  for (const f of forecasts) {
    forecastMap.set(String(f.product), f);
  }

  const incomingMap = new Map();
  for (const po of openPOs) {
    for (const item of po.items) {
      const key = String(item.product);
      const remaining = Math.max(0, item.quantityOrdered - (item.quantityReceived || 0));
      incomingMap.set(key, (incomingMap.get(key) || 0) + remaining);
    }
  }

  const risks = [];
  const now = new Date();

  for (const product of products) {
    const pid = String(product._id);
    const currentStock = stockMap.get(pid) || 0;
    const incomingStock = incomingMap.get(pid) || 0;
    const forecast = forecastMap.get(pid);
    const avgDaily = forecast?.metrics?.avgDailyDemand || 0;
    const ma7 = forecast?.metrics?.movingAvg7Day || 0;
    const ma30 = forecast?.metrics?.movingAvg30Day || 0;
    const leadTime = product.preferredSupplier?.averageLeadTimeDays || product.leadTimeDays || 7;
    const daysOfSupply = avgDaily > 0 ? Math.round((currentStock / avgDaily) * 10) / 10 : null;

    // 1. Out of stock or imminent stock shortage
    if (currentStock === 0) {
      risks.push({
        id: `stockout-${pid}`,
        riskType: 'Stock Shortage',
        riskLevel: 'Critical',
        title: `Out of Stock: ${product.name}`,
        reason: `Available stock is 0 ${product.unit} across all warehouses${
          incomingStock > 0 ? ` (${incomingStock} units incoming via open POs)` : ' with no open replenishment orders'
        }.`,
        recommendedAction: incomingStock > 0 ? 'Expedite open purchase order delivery.' : 'Create an urgent Purchase Order immediately.',
        product: { _id: product._id, name: product.name, sku: product.sku, category: product.category },
        metrics: { currentStock, reorderLevel: product.reorderLevel, incomingStock, daysOfSupply: 0 },
      });
    } else if (daysOfSupply !== null && daysOfSupply < leadTime && incomingStock === 0) {
      risks.push({
        id: `leadtime-shortage-${pid}`,
        riskType: 'Stock Shortage',
        riskLevel: daysOfSupply <= 3 ? 'Critical' : 'High',
        title: `Stockout Before Replenishment: ${product.name}`,
        reason: `Only ${daysOfSupply} days of supply remain (${currentStock} units at ${avgDaily}/day), which is shorter than the supplier lead time of ${leadTime} days.`,
        recommendedAction: `Order replenishment now to cover the ${leadTime}-day lead time gap.`,
        product: { _id: product._id, name: product.name, sku: product.sku, category: product.category },
        metrics: { currentStock, reorderLevel: product.reorderLevel, daysOfSupply, leadTime },
      });
    } else if (currentStock <= product.reorderLevel) {
      // 2. At or below reorder level
      risks.push({
        id: `reorder-${pid}`,
        riskType: 'Approaching Reorder Level',
        riskLevel: 'High',
        title: `Below Reorder Threshold: ${product.name}`,
        reason: `Current stock (${currentStock} ${product.unit}) has reached or fallen below the configured reorder threshold (${product.reorderLevel} ${product.unit}).`,
        recommendedAction: 'Review Smart Reorder Recommendations and issue a Purchase Order.',
        product: { _id: product._id, name: product.name, sku: product.sku, category: product.category },
        metrics: { currentStock, reorderLevel: product.reorderLevel, incomingStock, daysOfSupply },
      });
    } else if (currentStock <= Math.ceil(product.reorderLevel * 1.25)) {
      risks.push({
        id: `approaching-${pid}`,
        riskType: 'Approaching Reorder Level',
        riskLevel: 'Medium',
        title: `Approaching Reorder Level: ${product.name}`,
        reason: `Stock (${currentStock} ${product.unit}) is within 25% of the reorder threshold (${product.reorderLevel} ${product.unit}).`,
        recommendedAction: 'Monitor daily consumption and prepare next replenishment cycle.',
        product: { _id: product._id, name: product.name, sku: product.sku, category: product.category },
        metrics: { currentStock, reorderLevel: product.reorderLevel, daysOfSupply },
      });
    }

    // 3. Excess Inventory
    const optimal = product.optimalStockLevel || Math.max(product.reorderLevel * 4, 80);
    if (currentStock > optimal * 1.8 && (daysOfSupply === null || daysOfSupply > 90)) {
      risks.push({
        id: `excess-${pid}`,
        riskType: 'Excess Inventory',
        riskLevel: currentStock > optimal * 2.5 ? 'Medium' : 'Low',
        title: `Overstock Warning: ${product.name}`,
        reason: `On-hand quantity (${currentStock} ${product.unit}) is ${Math.round(
          (currentStock / optimal) * 100
        )}% of optimal target (${optimal} ${product.unit})${
          daysOfSupply ? ` (~${daysOfSupply} days of supply)` : ' with minimal recent demand'
        }.`,
        recommendedAction: 'Pause reorders and consider promotional discounting or inter-warehouse rebalancing.',
        product: { _id: product._id, name: product.name, sku: product.sku, category: product.category },
        metrics: { currentStock, optimalStockLevel: optimal, daysOfSupply },
      });
    }

    // 4. Unusual Sales Increase / Demand Spike
    if (ma30 > 0 && ma7 >= ma30 * 1.45 && ma7 >= 1.5) {
      const surgePct = Math.round(((ma7 - ma30) / ma30) * 100);
      risks.push({
        id: `spike-${pid}`,
        riskType: 'Unusual Sales Increase',
        riskLevel: surgePct >= 80 ? 'High' : 'Medium',
        title: `Demand Surge (+${surgePct}%): ${product.name}`,
        reason: `7-day moving average (${ma7} units/day) jumped ${surgePct}% above the 30-day baseline (${ma30} units/day).`,
        recommendedAction: 'Increase safety stock buffer and verify supplier capacity for accelerated replenishment.',
        product: { _id: product._id, name: product.name, sku: product.sku, category: product.category },
        metrics: { movingAvg7Day: ma7, movingAvg30Day: ma30, surgePct },
      });
    }
  }

  // 5. Supplier Delivery Delays on Open Purchase Orders
  for (const po of openPOs) {
    if (po.expectedDeliveryDate && new Date(po.expectedDeliveryDate) < now) {
      const daysOverdue = Math.ceil(
        (now.getTime() - new Date(po.expectedDeliveryDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      risks.push({
        id: `po-delay-${po._id}`,
        riskType: 'Supplier Delivery Delay',
        riskLevel: daysOverdue >= 5 ? 'Critical' : 'High',
        title: `Overdue Purchase Order ${po.poNumber}`,
        reason: `PO ${po.poNumber} from ${po.supplier?.name || 'Supplier'} is ${daysOverdue} day(s) past its expected delivery date (${new Date(
          po.expectedDeliveryDate
        ).toLocaleDateString()}).`,
        recommendedAction: 'Contact supplier immediately for revised ETA or source from an alternate vendor.',
        supplier: po.supplier ? { _id: po.supplier._id, name: po.supplier.name } : null,
        purchaseOrder: { _id: po._id, poNumber: po.poNumber, status: po.status },
        metrics: { daysOverdue },
      });
    }
  }

  // Underperforming Suppliers
  for (const sup of suppliers) {
    if (sup.totalOrdersDelivered >= 3 && sup.onTimeDeliveryRate < 75) {
      risks.push({
        id: `supplier-perf-${sup._id}`,
        riskType: 'Supplier Delivery Delay',
        riskLevel: sup.onTimeDeliveryRate < 60 ? 'High' : 'Medium',
        title: `Low On-Time Reliability: ${sup.name}`,
        reason: `${sup.name} has an on-time delivery rate of ${sup.onTimeDeliveryRate}% across ${sup.totalOrdersDelivered} completed deliveries.`,
        recommendedAction: 'Diversify sourcing to backup suppliers for critical SKUs.',
        supplier: { _id: sup._id, name: sup.name, code: sup.code },
        metrics: { onTimeDeliveryRate: sup.onTimeDeliveryRate, reliabilityScore: sup.reliabilityScore },
      });
    }
  }

  risks.sort((a, b) => SEVERITY_RANK[b.riskLevel] - SEVERITY_RANK[a.riskLevel]);

  const summary = {
    totalRisks: risks.length,
    critical: risks.filter((r) => r.riskLevel === 'Critical').length,
    high: risks.filter((r) => r.riskLevel === 'High').length,
    medium: risks.filter((r) => r.riskLevel === 'Medium').length,
    low: risks.filter((r) => r.riskLevel === 'Low').length,
  };

  return { summary, risks };
};

module.exports = { analyzeSupplyChainRisks };
