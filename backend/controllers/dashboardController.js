const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const SalesOrder = require('../models/SalesOrder');
const Inventory = require('../models/Inventory');
const Forecast = require('../models/Forecast');
const Activity = require('../models/Activity');
const Notification = require('../models/Notification');
const StockMovement = require('../models/StockMovement');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');

const getDashboardData = asyncHandler(async (req, res) => {
  const [
    products,
    totalSuppliers,
    purchaseOrders,
    salesOrders,
    inventories,
    forecasts,
    recentActivities,
    criticalAlerts,
  ] = await Promise.all([
    Product.find({ status: 'Active' }).lean(),
    Supplier.countDocuments({ status: 'Active' }),
    PurchaseOrder.find().lean(),
    SalesOrder.find({ status: { $ne: 'Cancelled' } }).lean(),
    Inventory.find().populate('product', 'unitPrice reorderLevel name sku').lean(),
    Forecast.find().populate('product', 'name sku').lean(),
    Activity.find().sort({ createdAt: -1 }).limit(10).lean(),
    Notification.find({ isRead: false })
      .sort({ severity: 1, createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  // Aggregate total stock per product across all warehouses
  const stockByProduct = new Map();
  let totalInventoryValue = 0;

  for (const inv of inventories) {
    if (!inv.product) continue;
    const pid = String(inv.product._id);
    stockByProduct.set(pid, (stockByProduct.get(pid) || 0) + inv.quantity);
    totalInventoryValue += inv.quantity * (inv.product.unitPrice || 0);
  }

  let lowStockProducts = 0;
  let outOfStockProducts = 0;

  for (const prod of products) {
    const qty = stockByProduct.get(String(prod._id)) || 0;
    if (qty === 0) outOfStockProducts += 1;
    else if (qty <= prod.reorderLevel) lowStockProducts += 1;
  }

  const totalPurchaseOrders = purchaseOrders.length;
  const pendingOrders =
    purchaseOrders.filter((p) => ['Pending', 'Approved', 'Ordered', 'Partially Received'].includes(p.status)).length +
    salesOrders.filter((s) => ['Draft', 'Confirmed', 'Processing'].includes(s.status)).length;

  // Predicted demand overview (sum across active products)
  const predictedNext7Days = forecasts.reduce((s, f) => s + (f.predictions?.next7Days || 0), 0);
  const predictedNext30Days = forecasts.reduce((s, f) => s + (f.predictions?.next30Days || 0), 0);
  const predictedNext90Days = forecasts.reduce((s, f) => s + (f.predictions?.next90Days || 0), 0);

  // Monthly Sales Chart (last 6 months aggregated from SalesOrder)
  const monthlyMap = new Map();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
    monthlyMap.set(key, { month: label, revenue: 0, orders: 0, unitsSold: 0 });
  }

  for (const so of salesOrders) {
    const d = new Date(so.orderDate || so.createdAt);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (monthlyMap.has(key)) {
      const entry = monthlyMap.get(key);
      entry.revenue = Math.round((entry.revenue + so.totalAmount) * 100) / 100;
      entry.orders += 1;
      entry.unitsSold += so.items.reduce((s, item) => s + item.quantity, 0);
    }
  }
  const monthlySalesChart = Array.from(monthlyMap.values());

  // Inventory Trend Chart (inbound vs outbound stock movements over last 14 days)
  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const movements = await StockMovement.find({ createdAt: { $gte: fourteenDaysAgo } }).lean();
  const trendMap = new Map();
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    trendMap.set(key, {
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      inbound: 0,
      outbound: 0,
    });
  }

  for (const mv of movements) {
    const key = new Date(mv.createdAt).toISOString().slice(0, 10);
    if (trendMap.has(key)) {
      const bucket = trendMap.get(key);
      if (mv.quantityChange > 0) bucket.inbound += mv.quantityChange;
      else bucket.outbound += Math.abs(mv.quantityChange);
    }
  }
  const inventoryTrendChart = Array.from(trendMap.values());

  // Top predicted demand products
  const topForecasts = forecasts
    .filter((f) => f.product)
    .sort((a, b) => (b.predictions?.next30Days || 0) - (a.predictions?.next30Days || 0))
    .slice(0, 5)
    .map((f) => ({
      productId: f.product._id,
      name: f.product.name,
      sku: f.product.sku,
      next7Days: f.predictions?.next7Days || 0,
      next30Days: f.predictions?.next30Days || 0,
      trendDirection: f.metrics?.trendDirection || 'Stable',
      isLimitedData: f.isLimitedData,
    }));

  sendResponse(res, 200, {
    data: {
      kpis: {
        totalProducts: products.length,
        totalInventoryValue: Math.round(totalInventoryValue * 100) / 100,
        totalSuppliers,
        totalPurchaseOrders,
        lowStockProducts,
        outOfStockProducts,
        pendingOrders,
        totalSalesRevenue: Math.round(salesOrders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100,
      },
      predictedDemandOverview: {
        next7Days: predictedNext7Days,
        next30Days: predictedNext30Days,
        next90Days: predictedNext90Days,
        topProducts: topForecasts,
      },
      monthlySalesChart,
      inventoryTrendChart,
      recentActivities,
      criticalAlerts,
    },
  });
});

module.exports = { getDashboardData };
