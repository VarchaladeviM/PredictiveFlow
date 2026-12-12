const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const Forecast = require('../models/Forecast');
const StockMovement = require('../models/StockMovement');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');

const getProducts = asyncHandler(async (req, res) => {
  const { search = '', category = '', status = '', page = 1, limit = 15 } = req.query;
  const query = {};

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { sku: { $regex: search, $options: 'i' } },
      { category: { $regex: search, $options: 'i' } },
    ];
  }
  if (category) query.category = category;
  if (status) query.status = status;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [products, total, categories, inventories] = await Promise.all([
    Product.find(query)
      .populate('preferredSupplier', 'name code reliabilityScore')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Product.countDocuments(query),
    Product.distinct('category'),
    Inventory.find().lean(),
  ]);

  const stockMap = new Map();
  for (const inv of inventories) {
    const pid = String(inv.product);
    stockMap.set(pid, (stockMap.get(pid) || 0) + inv.quantity);
  }

  const enriched = products.map((p) => {
    const totalStock = stockMap.get(String(p._id)) || 0;
    let stockHealth = 'In Stock';
    if (totalStock === 0) stockHealth = 'Out of Stock';
    else if (totalStock <= p.reorderLevel) stockHealth = 'Low Stock';
    return { ...p, totalStock, stockHealth };
  });

  sendResponse(res, 200, {
    data: enriched,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      categories: categories.sort(),
    },
  });
});

const getProductById = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('preferredSupplier', 'name code email phone reliabilityScore averageLeadTimeDays')
    .populate('createdBy', 'name email')
    .lean();

  if (!product) throw new AppError('Product not found', 404);

  const [warehouseStocks, forecast, recentMovements] = await Promise.all([
    Inventory.find({ product: product._id }).populate('warehouse', 'name code location').lean(),
    Forecast.findOne({ product: product._id }).lean(),
    StockMovement.find({ product: product._id })
      .populate('warehouse', 'name code')
      .populate('performedBy', 'name')
      .sort({ createdAt: -1 })
      .limit(15)
      .lean(),
  ]);

  const totalStock = warehouseStocks.reduce((sum, i) => sum + i.quantity, 0);

  sendResponse(res, 200, {
    data: {
      ...product,
      totalStock,
      warehouseStocks,
      forecast,
      recentMovements,
    },
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const payload = {
    ...req.body,
    sku: req.body.sku.toUpperCase().trim(),
    preferredSupplier: req.body.preferredSupplier || null,
    createdBy: req.user._id,
  };

  const product = await Product.create(payload);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'CREATE_PRODUCT',
    module: 'Products',
    description: `Created product ${product.name} (${product.sku})`,
    entityType: 'Product',
    entityId: product._id,
  });

  sendResponse(res, 201, { message: 'Product created successfully', data: product });
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404);

  const updates = { ...req.body };
  if (updates.sku) updates.sku = updates.sku.toUpperCase().trim();
  if (updates.preferredSupplier === '') updates.preferredSupplier = null;

  Object.assign(product, updates);
  await product.save();

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'UPDATE_PRODUCT',
    module: 'Products',
    description: `Updated product ${product.name} (${product.sku})`,
    entityType: 'Product',
    entityId: product._id,
  });

  sendResponse(res, 200, { message: 'Product updated successfully', data: product });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found', 404);

  const nonZeroInventory = await Inventory.findOne({ product: product._id, quantity: { $gt: 0 } });
  if (nonZeroInventory) {
    throw new AppError(
      'Cannot delete product with existing stock on hand. Zero out inventory or mark status as Discontinued.',
      400
    );
  }

  await Promise.all([
    Inventory.deleteMany({ product: product._id }),
    Forecast.deleteMany({ product: product._id }),
    Product.findByIdAndDelete(product._id),
  ]);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'DELETE_PRODUCT',
    module: 'Products',
    description: `Deleted product ${product.name} (${product.sku})`,
    entityType: 'Product',
    entityId: product._id,
  });

  sendResponse(res, 200, { message: 'Product deleted successfully' });
});

module.exports = {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
