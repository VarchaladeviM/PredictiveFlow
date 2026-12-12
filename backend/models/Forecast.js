const mongoose = require('mongoose');

const dailySeriesSchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    actual: { type: Number, default: null },
    predicted: { type: Number, required: true },
    isForecast: { type: Boolean, default: false },
  },
  { _id: false }
);

const forecastSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      unique: true,
    },
    generatedAt: {
      type: Date,
      default: Date.now,
    },
    dataPointsCount: {
      type: Number,
      default: 0,
    },
    daysOfHistory: {
      type: Number,
      default: 0,
    },
    isLimitedData: {
      type: Boolean,
      default: true,
    },
    dataNotice: {
      type: String,
      default: '',
    },
    confidenceLevel: {
      type: String,
      enum: ['High', 'Medium', 'Low'],
      default: 'Low',
    },
    methodology: {
      type: String,
      default: 'Weighted Moving Average + Linear Trend Regression',
    },
    metrics: {
      avgDailyDemand: { type: Number, default: 0 },
      movingAvg7Day: { type: Number, default: 0 },
      movingAvg30Day: { type: Number, default: 0 },
      movingAvg90Day: { type: Number, default: 0 },
      trendSlope: { type: Number, default: 0 },
      trendDirection: {
        type: String,
        enum: ['Increasing', 'Stable', 'Decreasing'],
        default: 'Stable',
      },
      mae: { type: Number, default: 0 },
      mape: { type: Number, default: 0 },
    },
    predictions: {
      next7Days: { type: Number, default: 0 },
      next30Days: { type: Number, default: 0 },
      next90Days: { type: Number, default: 0 },
    },
    dailySeries: [dailySeriesSchema],
  },
  {
    timestamps: true,
  }
);

forecastSchema.index({ generatedAt: -1 });

module.exports = mongoose.model('Forecast', forecastSchema);
