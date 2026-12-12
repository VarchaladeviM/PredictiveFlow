const SalesOrder = require('../models/SalesOrder');
const Product = require('../models/Product');
const Forecast = require('../models/Forecast');

const formatDateKey = (date) => {
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDays = (date, days) => {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
};

const round2 = (val) => Math.round((val + Number.EPSILON) * 100) / 100;

/**
 * Simple Moving Average over the last `windowSize` elements of an array.
 */
const calcSMA = (values, windowSize) => {
  if (!values.length) return 0;
  const slice = values.slice(-Math.min(windowSize, values.length));
  const sum = slice.reduce((acc, v) => acc + v, 0);
  return sum / slice.length;
};

/**
 * Ordinary Least Squares linear regression slope on y_0, y_1, ..., y_{n-1}.
 */
const calcLinearSlope = (values) => {
  const n = values.length;
  if (n < 3) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += values[i];
    sumXY += i * values[i];
    sumXX += i * i;
  }
  const denominator = n * sumXX - sumX * sumX;
  if (denominator === 0) return 0;
  return (n * sumXY - sumX * sumY) / denominator;
};

/**
 * Generates and persists a demand forecast for a single product based on real historical SalesOrder data.
 */
const generateProductForecast = async (productId) => {
  const product = await Product.findById(productId);
  if (!product) return null;

  const lookbackDays = 180;
  const startWindow = addDays(new Date(), -lookbackDays);

  const orders = await SalesOrder.find({
    'items.product': product._id,
    status: { $nin: ['Cancelled', 'Draft'] },
    orderDate: { $gte: startWindow },
  })
    .select('orderDate items')
    .sort({ orderDate: 1 })
    .lean();

  // Aggregate daily sales quantities for this product
  const dailyMap = new Map();
  let orderCount = 0;

  for (const order of orders) {
    const key = formatDateKey(order.orderDate);
    let qtyForProduct = 0;
    for (const item of order.items) {
      if (String(item.product) === String(product._id)) {
        qtyForProduct += Number(item.quantity || 0);
      }
    }
    if (qtyForProduct > 0) {
      orderCount += 1;
      dailyMap.set(key, (dailyMap.get(key) || 0) + qtyForProduct);
    }
  }

  const today = new Date();
  const todayKey = formatDateKey(today);

  if (dailyMap.size === 0) {
    const emptyForecast = await Forecast.findOneAndUpdate(
      { product: product._id },
      {
        product: product._id,
        generatedAt: new Date(),
        dataPointsCount: 0,
        daysOfHistory: 0,
        isLimitedData: true,
        dataNotice:
          'No historical sales orders found for this product. Predictions will activate once sales transactions are recorded.',
        confidenceLevel: 'Low',
        methodology: 'Weighted Moving Average + Linear Trend Regression',
        metrics: {
          avgDailyDemand: 0,
          movingAvg7Day: 0,
          movingAvg30Day: 0,
          movingAvg90Day: 0,
          trendSlope: 0,
          trendDirection: 'Stable',
          mae: 0,
          mape: 0,
        },
        predictions: { next7Days: 0, next30Days: 0, next90Days: 0 },
        dailySeries: [],
      },
      { upsert: true, new: true }
    );
    return emptyForecast;
  }

  const sortedKeys = Array.from(dailyMap.keys()).sort();
  const firstSaleDate = new Date(`${sortedKeys[0]}T00:00:00.000Z`);
  const todayDate = new Date(`${todayKey}T00:00:00.000Z`);
  const spanDays = Math.max(
    1,
    Math.round((todayDate.getTime() - firstSaleDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
  );

  // Build contiguous daily series from first sale up to today
  const historicalDates = [];
  const historicalValues = [];
  for (let i = 0; i < spanDays; i++) {
    const d = addDays(firstSaleDate, i);
    const key = formatDateKey(d);
    historicalDates.push(key);
    historicalValues.push(dailyMap.get(key) || 0);
  }

  const movingAvg7 = calcSMA(historicalValues, 7);
  const movingAvg30 = calcSMA(historicalValues, 30);
  const movingAvg90 = calcSMA(historicalValues, 90);
  const avgDailyDemand =
    historicalValues.reduce((a, b) => a + b, 0) / historicalValues.length;

  // Weighted baseline: prioritize recent dynamics while stabilizing with 30 & 90 day windows
  let baseDailyRate;
  if (spanDays >= 30) {
    baseDailyRate = 0.5 * movingAvg7 + 0.3 * movingAvg30 + 0.2 * movingAvg90;
  } else if (spanDays >= 7) {
    baseDailyRate = 0.65 * movingAvg7 + 0.35 * avgDailyDemand;
  } else {
    baseDailyRate = avgDailyDemand;
  }

  // Trend slope calculated over recent up to 30 days
  const trendWindow = historicalValues.slice(-Math.min(30, historicalValues.length));
  const rawSlope = calcLinearSlope(trendWindow);
  // Dampen slope so short noisy spikes do not explode 90-day projections
  const dampenedSlope = Math.max(-baseDailyRate * 0.03, Math.min(baseDailyRate * 0.03, rawSlope * 0.35));

  let trendDirection = 'Stable';
  if (rawSlope > Math.max(0.05, avgDailyDemand * 0.015)) {
    trendDirection = 'Increasing';
  } else if (rawSlope < -Math.max(0.05, avgDailyDemand * 0.015)) {
    trendDirection = 'Decreasing';
  }

  // Rolling backtest for actual vs predicted comparison (last up to 30 historical days)
  const backtestStartIdx = Math.max(0, historicalValues.length - 30);
  let absErrorSum = 0;
  let pctErrorSum = 0;
  let pctCount = 0;
  let backtestCount = 0;

  const dailySeries = [];

  for (let idx = backtestStartIdx; idx < historicalValues.length; idx++) {
    const actual = historicalValues[idx];
    let predicted;
    if (idx === 0) {
      predicted = actual;
    } else {
      const priorWindow = historicalValues.slice(Math.max(0, idx - 7), idx);
      predicted = priorWindow.reduce((s, v) => s + v, 0) / priorWindow.length;
    }
    predicted = round2(predicted);
    if (idx >= 3) {
      absErrorSum += Math.abs(actual - predicted);
      backtestCount += 1;
      if (actual > 0) {
        pctErrorSum += Math.abs(actual - predicted) / actual;
        pctCount += 1;
      }
    }
    dailySeries.push({
      date: historicalDates[idx],
      actual: round2(actual),
      predicted,
      isForecast: false,
    });
  }

  const mae = backtestCount > 0 ? round2(absErrorSum / backtestCount) : 0;
  const mape = pctCount > 0 ? round2((pctErrorSum / pctCount) * 100) : 0;

  // Project next 30 days into dailySeries and accumulate 7, 30, 90 day totals
  let next7Days = 0;
  let next30Days = 0;
  let next90Days = 0;

  for (let day = 1; day <= 90; day++) {
    // Exponentially dampen trend over longer horizons
    const decay = Math.exp(-day / 45);
    const projectedDaily = Math.max(0, baseDailyRate + dampenedSlope * day * decay);
    if (day <= 7) next7Days += projectedDaily;
    if (day <= 30) next30Days += projectedDaily;
    next90Days += projectedDaily;

    if (day <= 30) {
      dailySeries.push({
        date: formatDateKey(addDays(todayDate, day)),
        actual: null,
        predicted: round2(projectedDaily),
        isForecast: true,
      });
    }
  }

  // Honest limited-data assessment
  const isLimitedData = spanDays < 14 || orderCount < 5;
  let confidenceLevel = 'Low';
  let dataNotice = '';

  if (spanDays >= 30 && orderCount >= 10) {
    confidenceLevel = 'High';
    dataNotice = `Forecast backed by ${orderCount} orders across ${spanDays} days of historical sales.`;
  } else if (spanDays >= 14 && orderCount >= 5) {
    confidenceLevel = 'Medium';
    dataNotice = `Moderate history (${orderCount} orders over ${spanDays} days). Accuracy improves as more sales accumulate.`;
  } else {
    confidenceLevel = 'Low';
    dataNotice = `Limited historical data (${orderCount} orders over ${spanDays} days). Forecast uses early moving averages and should be reviewed manually.`;
  }

  const saved = await Forecast.findOneAndUpdate(
    { product: product._id },
    {
      product: product._id,
      generatedAt: new Date(),
      dataPointsCount: orderCount,
      daysOfHistory: spanDays,
      isLimitedData,
      dataNotice,
      confidenceLevel,
      methodology: 'Weighted Moving Average (7/30/90d) + Dampened OLS Linear Trend',
      metrics: {
        avgDailyDemand: round2(avgDailyDemand),
        movingAvg7Day: round2(movingAvg7),
        movingAvg30Day: round2(movingAvg30),
        movingAvg90Day: round2(movingAvg90),
        trendSlope: round2(rawSlope),
        trendDirection,
        mae,
        mape,
      },
      predictions: {
        next7Days: Math.round(next7Days),
        next30Days: Math.round(next30Days),
        next90Days: Math.round(next90Days),
      },
      dailySeries,
    },
    { upsert: true, new: true }
  );

  return saved;
};

/**
 * Recalculates forecasts for all active products (or a subset of product IDs).
 */
const recalculateForecasts = async (productIds = null) => {
  const query = { status: 'Active' };
  if (Array.isArray(productIds) && productIds.length > 0) {
    query._id = { $in: productIds };
  }
  const products = await Product.find(query).select('_id').lean();
  const results = [];
  for (const p of products) {
    const f = await generateProductForecast(p._id);
    if (f) results.push(f);
  }
  return results;
};

module.exports = {
  generateProductForecast,
  recalculateForecasts,
};
