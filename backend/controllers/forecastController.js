const Forecast = require('../models/Forecast');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { generateProductForecast, recalculateForecasts } = require('../services/forecastService');
const { logActivity } = require('../services/activityService');

const getForecasts = asyncHandler(async (req, res) => {
  const { search = '', confidence = '', trend = '' } = req.query;

  const [products, existingForecasts, inventories] = await Promise.all([
    Product.find({ status: 'Active' }).select('name sku category unitPrice reorderLevel unit').lean(),
    Forecast.find().populate('product', 'name sku category unitPrice reorderLevel unit').lean(),
    Inventory.find().lean(),
  ]);

  // Ensure every active product has a forecast generated
  if (existingForecasts.length < products.length) {
    const existingProductIds = new Set(existingForecasts.map((f) => String(f.product?._id || f.product)));
    const missingIds = products.filter((p) => !existingProductIds.has(String(p._id))).map((p) => p._id);
    if (missingIds.length > 0) {
      await recalculateForecasts(missingIds);
    }
  }

  let forecasts = await Forecast.find()
    .populate('product', 'name sku category unitPrice reorderLevel unit status')
    .sort({ 'predictions.next30Days': -1 })
    .lean();

  forecasts = forecasts.filter((f) => f.product && f.product.status === 'Active');

  const stockMap = new Map();
  for (const inv of inventories) {
    const pid = String(inv.product);
    stockMap.set(pid, (stockMap.get(pid) || 0) + inv.quantity);
  }

  let enriched = forecasts.map((f) => ({
    ...f,
    currentStock: stockMap.get(String(f.product._id)) || 0,
  }));

  if (search) {
    const q = search.toLowerCase();
    enriched = enriched.filter(
      (f) =>
        f.product.name.toLowerCase().includes(q) ||
        f.product.sku.toLowerCase().includes(q) ||
        f.product.category.toLowerCase().includes(q)
    );
  }
  if (confidence) {
    enriched = enriched.filter((f) => f.confidenceLevel === confidence);
  }
  if (trend) {
    enriched = enriched.filter((f) => f.metrics?.trendDirection === trend);
  }

  const totals = {
    totalProductsAnalyzed: enriched.length,
    predictedNext7Days: enriched.reduce((s, f) => s + (f.predictions?.next7Days || 0), 0),
    predictedNext30Days: enriched.reduce((s, f) => s + (f.predictions?.next30Days || 0), 0),
    predictedNext90Days: enriched.reduce((s, f) => s + (f.predictions?.next90Days || 0), 0),
    limitedDataCount: enriched.filter((f) => f.isLimitedData).length,
  };

  sendResponse(res, 200, {
    data: enriched,
    meta: totals,
  });
});

const getProductForecast = asyncHandler(async (req, res) => {
  let forecast = await Forecast.findOne({ product: req.params.productId }).populate(
    'product',
    'name sku category unitPrice reorderLevel unit'
  );
  if (!forecast) {
    forecast = await generateProductForecast(req.params.productId);
    if (!forecast) throw new AppError('Product not found', 404);
    forecast = await Forecast.findById(forecast._id).populate(
      'product',
      'name sku category unitPrice reorderLevel unit'
    );
  }
  sendResponse(res, 200, { data: forecast });
});

const triggerRecalculate = asyncHandler(async (req, res) => {
  const { productId } = req.body || {};
  const results = await recalculateForecasts(productId ? [productId] : null);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'RECALCULATE_FORECASTS',
    module: 'Forecasting',
    description: `Recalculated demand forecasts for ${results.length} product(s)`,
  });

  sendResponse(res, 200, {
    message: `Recalculated demand forecasts for ${results.length} product(s).`,
    data: { count: results.length },
  });
});

module.exports = {
  getForecasts,
  getProductForecast,
  triggerRecalculate,
};
