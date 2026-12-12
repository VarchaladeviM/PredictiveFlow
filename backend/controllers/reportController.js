const Inventory = require('../models/Inventory');
const SalesOrder = require('../models/SalesOrder');
const PurchaseOrder = require('../models/PurchaseOrder');
const Supplier = require('../models/Supplier');
const StockMovement = require('../models/StockMovement');
const Forecast = require('../models/Forecast');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');

const buildDateFilter = (field, startDate, endDate) => {
  const filter = {};
  if (startDate || endDate) {
    filter[field] = {};
    if (startDate) filter[field].$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter[field].$lte = end;
    }
  }
  return filter;
};

const toCsv = (headers, rows) => {
  const escape = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const headerLine = headers.map(escape).join(',');
  const dataLines = rows.map((row) => row.map(escape).join(','));
  return [headerLine, ...dataLines].join('\n');
};

const getReport = asyncHandler(async (req, res) => {
  const { type = 'inventory', startDate = '', endDate = '', format = 'json' } = req.query;

  let summary = {};
  let columns = [];
  let rows = [];
  let chartData = [];

  if (type === 'inventory') {
    const items = await Inventory.find()
      .populate('product', 'name sku category unitPrice reorderLevel unit')
      .populate('warehouse', 'name code')
      .lean();

    const valid = items.filter((i) => i.product && i.warehouse);
    columns = ['SKU', 'Product', 'Category', 'Warehouse', 'Quantity', 'Reorder Level', 'Unit Price', 'Total Value', 'Status'];
    rows = valid.map((i) => {
      const status =
        i.quantity === 0 ? 'Out of Stock' : i.quantity <= i.product.reorderLevel ? 'Low Stock' : 'Healthy';
      const val = Math.round(i.quantity * i.product.unitPrice * 100) / 100;
      return {
        sku: i.product.sku,
        product: i.product.name,
        category: i.product.category,
        warehouse: i.warehouse.name,
        quantity: i.quantity,
        reorderLevel: i.product.reorderLevel,
        unitPrice: i.product.unitPrice,
        totalValue: val,
        status,
      };
    });

    const byCategory = new Map();
    for (const r of rows) {
      byCategory.set(r.category, (byCategory.get(r.category) || 0) + r.totalValue);
    }
    chartData = Array.from(byCategory.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value * 100) / 100,
    }));

    summary = {
      totalItems: rows.length,
      totalUnits: rows.reduce((s, r) => s + r.quantity, 0),
      totalValuation: Math.round(rows.reduce((s, r) => s + r.totalValue, 0) * 100) / 100,
      lowOrOutCount: rows.filter((r) => r.status !== 'Healthy').length,
    };
  } else if (type === 'sales') {
    const filter = {
      status: { $ne: 'Cancelled' },
      ...buildDateFilter('orderDate', startDate, endDate),
    };
    const orders = await SalesOrder.find(filter)
      .populate('warehouse', 'name')
      .populate('items.product', 'name sku')
      .sort({ orderDate: -1 })
      .lean();

    columns = ['Order #', 'Date', 'Customer', 'Warehouse', 'Items', 'Subtotal', 'Tax', 'Total', 'Status'];
    rows = orders.map((o) => ({
      orderNumber: o.orderNumber,
      date: new Date(o.orderDate).toISOString().slice(0, 10),
      customer: o.customerName,
      warehouse: o.warehouse?.name || '-',
      itemsCount: o.items.reduce((s, i) => s + i.quantity, 0),
      subtotal: o.subtotal,
      tax: o.taxAmount,
      total: o.totalAmount,
      status: o.status,
    }));

    const productSales = new Map();
    for (const o of orders) {
      for (const i of o.items) {
        const name = i.product?.name || 'Unknown';
        productSales.set(name, (productSales.get(name) || 0) + i.lineTotal);
      }
    }
    chartData = Array.from(productSales.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }));

    summary = {
      totalOrders: orders.length,
      totalUnitsSold: rows.reduce((s, r) => s + r.itemsCount, 0),
      totalRevenue: Math.round(orders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100,
      avgOrderValue: orders.length
        ? Math.round((orders.reduce((s, o) => s + o.totalAmount, 0) / orders.length) * 100) / 100
        : 0,
    };
  } else if (type === 'suppliers') {
    const suppliers = await Supplier.find().sort({ reliabilityScore: -1 }).lean();
    columns = ['Code', 'Supplier', 'Contact', 'Lead Time (d)', 'On-Time %', 'Reliability', 'Delivered', 'Delayed', 'Status'];
    rows = suppliers.map((s) => ({
      code: s.code,
      supplier: s.name,
      contact: s.contactPerson,
      leadTime: s.averageLeadTimeDays,
      onTimeRate: s.onTimeDeliveryRate,
      reliabilityScore: s.reliabilityScore,
      delivered: s.totalOrdersDelivered,
      delayed: s.delayedDeliveries,
      status: s.status,
    }));
    chartData = suppliers.map((s) => ({ name: s.name, value: s.reliabilityScore }));
    summary = {
      totalSuppliers: suppliers.length,
      avgReliability: suppliers.length
        ? Math.round(suppliers.reduce((sum, s) => sum + s.reliabilityScore, 0) / suppliers.length)
        : 0,
      avgOnTimeRate: suppliers.length
        ? Math.round(suppliers.reduce((sum, s) => sum + s.onTimeDeliveryRate, 0) / suppliers.length)
        : 0,
    };
  } else if (type === 'purchases') {
    const filter = buildDateFilter('orderDate', startDate, endDate);
    const pos = await PurchaseOrder.find(filter)
      .populate('supplier', 'name')
      .populate('warehouse', 'name')
      .sort({ orderDate: -1 })
      .lean();

    columns = ['PO #', 'Order Date', 'Expected Date', 'Supplier', 'Warehouse', 'Total Amount', 'Status'];
    rows = pos.map((p) => ({
      poNumber: p.poNumber,
      orderDate: new Date(p.orderDate).toISOString().slice(0, 10),
      expectedDate: new Date(p.expectedDeliveryDate).toISOString().slice(0, 10),
      supplier: p.supplier?.name || '-',
      warehouse: p.warehouse?.name || '-',
      totalAmount: p.totalAmount,
      status: p.status,
    }));

    const byStatus = new Map();
    for (const p of pos) {
      byStatus.set(p.status, (byStatus.get(p.status) || 0) + p.totalAmount);
    }
    chartData = Array.from(byStatus.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value * 100) / 100,
    }));

    summary = {
      totalPOs: pos.length,
      totalSpend: Math.round(pos.reduce((s, p) => s + p.totalAmount, 0) * 100) / 100,
      receivedCount: pos.filter((p) => p.status === 'Received').length,
      openCount: pos.filter((p) => ['Pending', 'Approved', 'Ordered', 'Partially Received'].includes(p.status)).length,
    };
  } else if (type === 'movements') {
    const filter = buildDateFilter('createdAt', startDate, endDate);
    const moves = await StockMovement.find(filter)
      .populate('product', 'name sku')
      .populate('warehouse', 'name')
      .populate('performedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();

    columns = ['Date', 'Product', 'SKU', 'Warehouse', 'Type', 'Change', 'New Qty', 'Reason', 'User'];
    rows = moves.map((m) => ({
      date: new Date(m.createdAt).toISOString().slice(0, 10),
      product: m.product?.name || '-',
      sku: m.product?.sku || '-',
      warehouse: m.warehouse?.name || '-',
      type: m.type,
      change: m.quantityChange,
      newQuantity: m.newQuantity,
      reason: m.reason,
      user: m.performedBy?.name || 'System',
    }));

    const byType = new Map();
    for (const m of moves) {
      byType.set(m.type, (byType.get(m.type) || 0) + Math.abs(m.quantityChange));
    }
    chartData = Array.from(byType.entries()).map(([name, value]) => ({ name, value }));

    summary = {
      totalMovements: moves.length,
      totalInboundUnits: moves.filter((m) => m.quantityChange > 0).reduce((s, m) => s + m.quantityChange, 0),
      totalOutboundUnits: moves.filter((m) => m.quantityChange < 0).reduce((s, m) => s + Math.abs(m.quantityChange), 0),
    };
  } else if (type === 'forecasts') {
    const forecasts = await Forecast.find().populate('product', 'name sku category').lean();
    const valid = forecasts.filter((f) => f.product);

    columns = ['SKU', 'Product', 'Avg Daily', '7d Forecast', '30d Forecast', '90d Forecast', 'Trend', 'Confidence', 'MAPE %'];
    rows = valid.map((f) => ({
      sku: f.product.sku,
      product: f.product.name,
      avgDaily: f.metrics?.avgDailyDemand || 0,
      next7Days: f.predictions?.next7Days || 0,
      next30Days: f.predictions?.next30Days || 0,
      next90Days: f.predictions?.next90Days || 0,
      trend: f.metrics?.trendDirection || 'Stable',
      confidence: f.confidenceLevel,
      mape: f.metrics?.mape || 0,
    }));

    chartData = valid
      .sort((a, b) => (b.predictions?.next30Days || 0) - (a.predictions?.next30Days || 0))
      .slice(0, 8)
      .map((f) => ({ name: f.product.sku, value: f.predictions?.next30Days || 0 }));

    summary = {
      productsForecasted: valid.length,
      total30DayDemand: valid.reduce((s, f) => s + (f.predictions?.next30Days || 0), 0),
      total90DayDemand: valid.reduce((s, f) => s + (f.predictions?.next90Days || 0), 0),
      highConfidenceCount: valid.filter((f) => f.confidenceLevel === 'High').length,
    };
  }

  if (format === 'csv') {
    const csvRows = rows.map((r) => Object.values(r));
    const csvContent = toCsv(columns, csvRows);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="predictiveflow-${type}-report.csv"`);
    return res.status(200).send(csvContent);
  }

  sendResponse(res, 200, {
    data: { type, summary, columns, rows, chartData },
  });
});

module.exports = { getReport };
