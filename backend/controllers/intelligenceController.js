const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { analyzeSupplyChainRisks } = require('../services/riskService');
const { generateReorderRecommendations } = require('../services/reorderService');
const PurchaseOrder = require('../models/PurchaseOrder');
const Product = require('../models/Product');
const Supplier = require('../models/Supplier');
const Warehouse = require('../models/Warehouse');
const AppError = require('../utils/AppError');
const { generateCode } = require('../utils/numberGenerator');
const { logActivity } = require('../services/activityService');
const { createNotification } = require('../services/notificationService');

const getRiskAnalysis = asyncHandler(async (req, res) => {
  const { riskLevel = '', riskType = '' } = req.query;
  const result = await analyzeSupplyChainRisks();

  let risks = result.risks;
  if (riskLevel) risks = risks.filter((r) => r.riskLevel === riskLevel);
  if (riskType) risks = risks.filter((r) => r.riskType === riskType);

  sendResponse(res, 200, {
    data: risks,
    meta: result.summary,
  });
});

const getReorderRecommendations = asyncHandler(async (req, res) => {
  const recommendations = await generateReorderRecommendations();
  const totalEstimatedSpend = Math.round(
    recommendations.reduce((s, r) => s + r.estimatedCost, 0) * 100
  ) / 100;

  sendResponse(res, 200, {
    data: recommendations,
    meta: {
      totalRecommendations: recommendations.length,
      criticalCount: recommendations.filter((r) => r.urgency === 'Critical').length,
      totalEstimatedSpend,
    },
  });
});

const createPOFromRecommendation = asyncHandler(async (req, res) => {
  const { productId, supplierId, warehouseId, quantity, unitCost } = req.body;

  const [product, supplier, warehouse] = await Promise.all([
    Product.findById(productId),
    Supplier.findById(supplierId),
    Warehouse.findById(warehouseId),
  ]);

  if (!product) throw new AppError('Product not found', 404);
  if (!supplier) throw new AppError('Supplier not found', 404);
  if (!warehouse) throw new AppError('Warehouse not found', 404);

  const qty = Math.max(1, Number(quantity));
  const cost = Number(unitCost ?? (product.costPrice || product.unitPrice * 0.65));
  const subtotal = Math.round(qty * cost * 100) / 100;
  const expectedDeliveryDate = new Date();
  expectedDeliveryDate.setDate(expectedDeliveryDate.getDate() + (supplier.averageLeadTimeDays || 5));

  const po = await PurchaseOrder.create({
    poNumber: generateCode('PO'),
    supplier: supplier._id,
    warehouse: warehouse._id,
    items: [
      {
        product: product._id,
        quantityOrdered: qty,
        quantityReceived: 0,
        unitCost: cost,
        lineTotal: subtotal,
      },
    ],
    status: 'Pending',
    orderDate: new Date(),
    expectedDeliveryDate,
    subtotal,
    taxAmount: 0,
    shippingCost: 0,
    totalAmount: subtotal,
    notes: `Auto-generated from Smart Reorder Recommendation for ${product.name} (${product.sku}).`,
    createdBy: req.user._id,
  });

  await createNotification({
    type: 'PO_UPDATE',
    severity: 'info',
    title: `Smart Reorder PO Created: ${po.poNumber}`,
    message: `PO ${po.poNumber} for ${qty} units of ${product.name} created from Smart Reorder Recommendations.`,
    relatedEntity: { kind: 'PurchaseOrder', id: po._id },
  });

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'CREATE_PO_FROM_RECOMMENDATION',
    module: 'Reorder',
    description: `Generated PO ${po.poNumber} for ${qty}x ${product.name} from ${supplier.name}`,
    entityType: 'PurchaseOrder',
    entityId: po._id,
  });

  sendResponse(res, 201, {
    message: `Purchase Order ${po.poNumber} created successfully`,
    data: po,
  });
});

module.exports = {
  getRiskAnalysis,
  getReorderRecommendations,
  createPOFromRecommendation,
};
