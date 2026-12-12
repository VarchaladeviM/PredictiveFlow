require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Warehouse = require('../models/Warehouse');
const Supplier = require('../models/Supplier');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const PurchaseOrder = require('../models/PurchaseOrder');
const SalesOrder = require('../models/SalesOrder');
const StockMovement = require('../models/StockMovement');
const StockTransfer = require('../models/StockTransfer');
const Forecast = require('../models/Forecast');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const { recalculateForecasts } = require('../services/forecastService');
const { checkProductStockThresholds, createNotification } = require('../services/notificationService');

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(10, 0, 0, 0);
  return d;
};

const daysAhead = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(14, 0, 0, 0);
  return d;
};

const seedDatabase = async () => {
  await connectDB();
  console.log('Clearing existing collections...');

  await Promise.all([
    User.deleteMany({}),
    Warehouse.deleteMany({}),
    Supplier.deleteMany({}),
    Product.deleteMany({}),
    Inventory.deleteMany({}),
    PurchaseOrder.deleteMany({}),
    SalesOrder.deleteMany({}),
    StockMovement.deleteMany({}),
    StockTransfer.deleteMany({}),
    Forecast.deleteMany({}),
    Notification.deleteMany({}),
    Activity.deleteMany({}),
  ]);

  console.log('Seeding Users...');
  const [adminUser, managerUser, staffUser, staffUser2] = await User.create([
    {
      name: 'Elena Vance',
      email: 'admin@predictiveflow.com',
      password: 'Admin@123',
      role: 'Admin',
      department: 'Executive Operations',
      phone: '+1 (555) 201-8800',
      isActive: true,
    },
    {
      name: 'Marcus Sterling',
      email: 'manager@predictiveflow.com',
      password: 'Manager@123',
      role: 'Manager',
      department: 'Supply Chain & Procurement',
      phone: '+1 (555) 201-8812',
      isActive: true,
    },
    {
      name: 'Priya Nair',
      email: 'staff@predictiveflow.com',
      password: 'Staff@123',
      role: 'Staff',
      department: 'Warehouse Fulfillment',
      phone: '+1 (555) 201-8845',
      isActive: true,
    },
    {
      name: 'David Morales',
      email: 'david.m@predictiveflow.com',
      password: 'Staff@123',
      role: 'Staff',
      department: 'Logistics & Receiving',
      phone: '+1 (555) 201-8890',
      isActive: true,
    },
  ]);

  console.log('Seeding Warehouses...');
  const [whEast, whCentral, whWest, whMidwest] = await Warehouse.create([
    {
      name: 'East Coast Fulfillment Hub',
      code: 'WH-EWR-01',
      location: { address: '450 Port Newark Way', city: 'Newark', state: 'NJ', country: 'USA' },
      capacity: 15000,
      manager: managerUser._id,
      contactPhone: '+1 (973) 555-0142',
      status: 'Active',
    },
    {
      name: 'Central Distribution Center',
      code: 'WH-AUS-02',
      location: { address: '2100 Logistics Blvd', city: 'Austin', state: 'TX', country: 'USA' },
      capacity: 12000,
      manager: managerUser._id,
      contactPhone: '+1 (512) 555-0198',
      status: 'Active',
    },
    {
      name: 'Pacific Coast Depot',
      code: 'WH-SJC-03',
      location: { address: '890 Innovation Pkwy', city: 'San Jose', state: 'CA', country: 'USA' },
      capacity: 10000,
      manager: staffUser._id,
      contactPhone: '+1 (408) 555-0177',
      status: 'Active',
    },
    {
      name: 'Midwest Regional Vault',
      code: 'WH-ORD-04',
      location: { address: '1750 Freight Corridor', city: 'Chicago', state: 'IL', country: 'USA' },
      capacity: 8000,
      manager: staffUser2._id,
      contactPhone: '+1 (312) 555-0123',
      status: 'Active',
    },
  ]);

  adminUser.assignedWarehouses = [whEast._id, whCentral._id, whWest._id, whMidwest._id];
  managerUser.assignedWarehouses = [whEast._id, whCentral._id];
  staffUser.assignedWarehouses = [whEast._id, whWest._id];
  staffUser2.assignedWarehouses = [whMidwest._id];
  await Promise.all([adminUser.save(), managerUser.save(), staffUser.save(), staffUser2.save()]);

  console.log('Seeding Suppliers...');
  const [supApex, supVanguard, supPacific, supNordic, supSwiftPack] = await Supplier.create([
    {
      name: 'Apex Precision Electronics',
      code: 'SUP-APEX',
      contactPerson: 'Hannah Kim',
      email: 'orders@apexelectronics.io',
      phone: '+1 (408) 774-2200',
      address: { street: '1100 Silicon Way', city: 'Santa Clara', state: 'CA', country: 'USA', postalCode: '95054' },
      categories: ['Hardware & Scanners', 'IoT & Sensors', 'Networking'],
      paymentTerms: 'Net 30',
      averageLeadTimeDays: 5,
      reliabilityScore: 96,
      onTimeDeliveryRate: 95,
      totalOrdersDelivered: 22,
      onTimeDeliveries: 21,
      delayedDeliveries: 1,
      status: 'Active',
      notes: 'Primary Tier-1 electronics and sensor supplier with SLA guarantee.',
    },
    {
      name: 'Vanguard Industrial Systems',
      code: 'SUP-VANG',
      contactPerson: 'Robert Thorne',
      email: 'supply@vanguardind.com',
      phone: '+1 (312) 890-4410',
      address: { street: '740 Foundry Rd', city: 'Milwaukee', state: 'WI', country: 'USA', postalCode: '53202' },
      categories: ['Automation & Motors', 'Power & Backup'],
      paymentTerms: 'Net 45',
      averageLeadTimeDays: 8,
      reliabilityScore: 89,
      onTimeDeliveryRate: 86,
      totalOrdersDelivered: 14,
      onTimeDeliveries: 12,
      delayedDeliveries: 2,
      status: 'Active',
      notes: 'Industrial actuators, servo assemblies, and UPS systems.',
    },
    {
      name: 'Pacific Logistics Hardware',
      code: 'SUP-PACF',
      contactPerson: 'Claire Bennett',
      email: 'procurement@pacifichw.com',
      phone: '+1 (206) 619-3300',
      address: { street: '320 Harbor Ave', city: 'Seattle', state: 'WA', country: 'USA', postalCode: '98104' },
      categories: ['Hardware & Scanners', 'Safety & PPE'],
      paymentTerms: 'Net 30',
      averageLeadTimeDays: 6,
      reliabilityScore: 92,
      onTimeDeliveryRate: 91,
      totalOrdersDelivered: 11,
      onTimeDeliveries: 10,
      delayedDeliveries: 1,
      status: 'Active',
    },
    {
      name: 'Nordic Thermal & Print Corp',
      code: 'SUP-NORD',
      contactPerson: 'Soren Lindqvist',
      email: 'dispatch@nordicprint.com',
      phone: '+1 (617) 442-9080',
      address: { street: '85 Seaport Blvd', city: 'Boston', state: 'MA', country: 'USA', postalCode: '02210' },
      categories: ['Labeling & Print', 'Packaging Supplies'],
      paymentTerms: 'Net 15',
      averageLeadTimeDays: 9,
      reliabilityScore: 71,
      onTimeDeliveryRate: 67,
      totalOrdersDelivered: 9,
      onTimeDeliveries: 6,
      delayedDeliveries: 3,
      status: 'Active',
      notes: 'Experienced recent freight congestion delays on East Coast lane.',
    },
    {
      name: 'SwiftPack Global Materials',
      code: 'SUP-SWFT',
      contactPerson: 'Denise Alvarez',
      email: 'sales@swiftpackglobal.com',
      phone: '+1 (512) 334-7100',
      address: { street: '590 Commerce Park', city: 'Dallas', state: 'TX', country: 'USA', postalCode: '75207' },
      categories: ['Packaging Supplies', 'Safety & PPE'],
      paymentTerms: 'Net 30',
      averageLeadTimeDays: 4,
      reliabilityScore: 94,
      onTimeDeliveryRate: 94,
      totalOrdersDelivered: 18,
      onTimeDeliveries: 17,
      delayedDeliveries: 1,
      status: 'Active',
    },
  ]);

  console.log('Seeding Products...');
  const productsData = [
    {
      name: 'Zebra DS3678 Ultra-Rugged Barcode Scanner',
      sku: 'PF-SCN-101',
      category: 'Hardware & Scanners',
      description: 'Wireless 2D industrial barcode scanner with cradle and extended range.',
      unitPrice: 485,
      costPrice: 315,
      unit: 'pcs',
      reorderLevel: 35,
      optimalStockLevel: 120,
      preferredSupplier: supApex._id,
      leadTimeDays: 5,
      status: 'Active',
    },
    {
      name: 'Industrial Thermal Label Printer ZD621',
      sku: 'PF-PRT-102',
      category: 'Labeling & Print',
      description: 'High-speed 4-inch desktop thermal transfer shipping label printer.',
      unitPrice: 620,
      costPrice: 410,
      unit: 'pcs',
      reorderLevel: 20,
      optimalStockLevel: 70,
      preferredSupplier: supNordic._id,
      leadTimeDays: 9,
      status: 'Active',
    },
    {
      name: 'LoRaWAN Cold-Chain IoT Sensor Node',
      sku: 'PF-IOT-201',
      category: 'IoT & Sensors',
      description: 'Sub-zero calibrated temperature and humidity telemetry sensor with 5-year battery.',
      unitPrice: 145,
      costPrice: 88,
      unit: 'pcs',
      reorderLevel: 60,
      optimalStockLevel: 240,
      preferredSupplier: supApex._id,
      leadTimeDays: 5,
      status: 'Active',
    },
    {
      name: 'UHF Fixed RFID Portal Reader 4-Port',
      sku: 'PF-IOT-202',
      category: 'IoT & Sensors',
      description: 'Dock-door multi-antenna UHF RFID reader for automated pallet tracking.',
      unitPrice: 1290,
      costPrice: 840,
      unit: 'pcs',
      reorderLevel: 12,
      optimalStockLevel: 40,
      preferredSupplier: supApex._id,
      leadTimeDays: 6,
      status: 'Active',
    },
    {
      name: 'Rugged Warehouse Android Tablet 10"',
      sku: 'PF-HRD-301',
      category: 'Hardware & Scanners',
      description: 'IP65 forklift-mountable touchscreen terminal with Gorilla Glass.',
      unitPrice: 890,
      costPrice: 590,
      unit: 'pcs',
      reorderLevel: 25,
      optimalStockLevel: 85,
      preferredSupplier: supPacific._id,
      leadTimeDays: 6,
      status: 'Active',
    },
    {
      name: 'Brushless Conveyor Servo Motor 750W',
      sku: 'PF-AUT-401',
      category: 'Automation & Motors',
      description: 'Closed-loop high-torque servo motor for automated sortation lanes.',
      unitPrice: 540,
      costPrice: 350,
      unit: 'pcs',
      reorderLevel: 18,
      optimalStockLevel: 60,
      preferredSupplier: supVanguard._id,
      leadTimeDays: 8,
      status: 'Active',
    },
    {
      name: 'Smart Rack PDU & UPS 3000VA',
      sku: 'PF-PWR-501',
      category: 'Power & Backup',
      description: 'Online double-conversion rackmount uninterruptible power supply.',
      unitPrice: 1120,
      costPrice: 740,
      unit: 'pcs',
      reorderLevel: 10,
      optimalStockLevel: 35,
      preferredSupplier: supVanguard._id,
      leadTimeDays: 8,
      status: 'Active',
    },
    {
      name: 'Managed PoE+ Industrial Switch 24-Port',
      sku: 'PF-NET-601',
      category: 'Networking',
      description: 'DIN-rail mountable gigabit PoE+ switch for warehouse APs and cameras.',
      unitPrice: 430,
      costPrice: 270,
      unit: 'pcs',
      reorderLevel: 20,
      optimalStockLevel: 75,
      preferredSupplier: supApex._id,
      leadTimeDays: 5,
      status: 'Active',
    },
    {
      name: '4x6 Direct Thermal Shipping Labels (Case/12)',
      sku: 'PF-LBL-701',
      category: 'Labeling & Print',
      description: 'Perforated smudge-resistant thermal label rolls, 1000 labels per roll.',
      unitPrice: 68,
      costPrice: 34,
      unit: 'cases',
      reorderLevel: 80,
      optimalStockLevel: 300,
      preferredSupplier: supSwiftPack._id,
      leadTimeDays: 4,
      status: 'Active',
    },
    {
      name: 'Heavy-Duty Stretch Pallet Wrap 18" (4-Pack)',
      sku: 'PF-PKG-801',
      category: 'Packaging Supplies',
      description: '80-gauge puncture-resistant cast stretch film for pallet stabilization.',
      unitPrice: 82,
      costPrice: 44,
      unit: 'packs',
      reorderLevel: 50,
      optimalStockLevel: 180,
      preferredSupplier: supSwiftPack._id,
      leadTimeDays: 4,
      status: 'Active',
    },
    {
      name: 'ANSI Class 2 High-Vis Smart Safety Vest',
      sku: 'PF-PPE-901',
      category: 'Safety & PPE',
      description: 'Breathable mesh safety vest with radio clip and RFID badge pocket.',
      unitPrice: 24,
      costPrice: 11,
      unit: 'pcs',
      reorderLevel: 60,
      optimalStockLevel: 200,
      preferredSupplier: supPacific._id,
      leadTimeDays: 5,
      status: 'Active',
    },
    {
      name: 'Automated Pallet Dimensioning Camera Kit',
      sku: 'PF-IOT-205',
      category: 'IoT & Sensors',
      description: '3D LiDAR depth sensor rig for instant freight volume capture.',
      unitPrice: 1650,
      costPrice: 1100,
      unit: 'pcs',
      reorderLevel: 8,
      optimalStockLevel: 25,
      preferredSupplier: supApex._id,
      leadTimeDays: 7,
      status: 'Active',
    },
  ];

  const products = await Product.create(
    productsData.map((p) => ({ ...p, createdBy: adminUser._id }))
  );

  const prodBySku = Object.fromEntries(products.map((p) => [p.sku, p]));

  console.log('Seeding Inventory across Warehouses...');
  const inventoryPlan = [
    // Healthy products
    { sku: 'PF-SCN-101', stocks: [[whEast, 64, 'A-01'], [whCentral, 48, 'B-04'], [whWest, 32, 'C-02']] },
    // Low stock (below reorderLevel 20)
    { sku: 'PF-PRT-102', stocks: [[whEast, 8, 'A-05'], [whCentral, 6, 'B-09'], [whWest, 0, 'C-01']] },
    // Low stock & surging demand
    { sku: 'PF-IOT-201', stocks: [[whEast, 22, 'D-01'], [whCentral, 18, 'D-02'], [whWest, 9, 'D-03']] },
    // Out of stock completely!
    { sku: 'PF-IOT-202', stocks: [[whEast, 0, 'E-01'], [whCentral, 0, 'E-02']] },
    // Approaching reorder level
    { sku: 'PF-HRD-301', stocks: [[whEast, 14, 'A-11'], [whWest, 14, 'C-07']] },
    // Healthy
    { sku: 'PF-AUT-401', stocks: [[whCentral, 34, 'F-02'], [whMidwest, 22, 'M-01']] },
    // Low stock
    { sku: 'PF-PWR-501', stocks: [[whEast, 4, 'G-01'], [whMidwest, 3, 'M-04']] },
    // Healthy
    { sku: 'PF-NET-601', stocks: [[whEast, 30, 'H-01'], [whWest, 28, 'H-02']] },
    // High turnover labels - low stock
    { sku: 'PF-LBL-701', stocks: [[whEast, 30, 'L-01'], [whCentral, 25, 'L-02'], [whMidwest, 10, 'L-03']] },
    // Excess inventory! (optimal 180, current 440)
    { sku: 'PF-PKG-801', stocks: [[whEast, 210, 'P-01'], [whCentral, 140, 'P-02'], [whMidwest, 90, 'P-03']] },
    // Excess inventory
    { sku: 'PF-PPE-901', stocks: [[whEast, 160, 'S-01'], [whWest, 120, 'S-02']] },
    // Newer product with limited sales data
    { sku: 'PF-IOT-205', stocks: [[whWest, 15, 'D-09'], [whEast, 7, 'D-10']] },
  ];

  const invDocs = [];
  const movementDocs = [];

  for (const plan of inventoryPlan) {
    const product = prodBySku[plan.sku];
    for (const [wh, qty, bin] of plan.stocks) {
      invDocs.push({
        product: product._id,
        warehouse: wh._id,
        quantity: qty,
        binLocation: bin,
        lastRestockedAt: daysAgo(12),
        lastUpdatedBy: managerUser._id,
      });
      if (qty > 0) {
        movementDocs.push({
          product: product._id,
          warehouse: wh._id,
          type: 'IN',
          quantityChange: qty,
          previousQuantity: 0,
          newQuantity: qty,
          reason: 'Opening inventory balance',
          referenceType: 'Audit',
          performedBy: adminUser._id,
          createdAt: daysAgo(50),
        });
      }
    }
  }

  await Inventory.insertMany(invDocs);

  console.log('Seeding Historical Sales Orders (for real forecasting)...');
  const customers = [
    { name: 'Northstar Logistics LLC', email: 'purchasing@northstarlog.com' },
    { name: 'Cascade Cold Storage', email: 'ops@cascadecold.io' },
    { name: 'Meridian Freight Partners', email: 'supply@meridianfreight.com' },
    { name: 'Atlas Retail Fulfillment', email: 'inventory@atlasretail.com' },
    { name: 'Summit Pharma Distribution', email: 'procurement@summitpharma.org' },
  ];

  const salesOrdersToInsert = [];
  let soSeq = 1001;

  // Generate 50 days of realistic sales history for core products
  const primaryProducts = [
    { prod: prodBySku['PF-SCN-101'], wh: whEast, baseQty: 3, spikeRecent: false },
    { prod: prodBySku['PF-PRT-102'], wh: whCentral, baseQty: 2, spikeRecent: false },
    { prod: prodBySku['PF-IOT-201'], wh: whEast, baseQty: 4, spikeRecent: true }, // surging demand!
    { prod: prodBySku['PF-IOT-202'], wh: whEast, baseQty: 1, spikeRecent: false },
    { prod: prodBySku['PF-HRD-301'], wh: whWest, baseQty: 2, spikeRecent: false },
    { prod: prodBySku['PF-AUT-401'], wh: whCentral, baseQty: 1, spikeRecent: false },
    { prod: prodBySku['PF-NET-601'], wh: whEast, baseQty: 2, spikeRecent: false },
    { prod: prodBySku['PF-LBL-701'], wh: whEast, baseQty: 6, spikeRecent: true },
  ];

  for (let day = 48; day >= 0; day--) {
    // 2 to 3 orders on most days
    const ordersToday = day % 3 === 0 ? 1 : 2;
    for (let k = 0; k < ordersToday; k++) {
      const pick = primaryProducts[(day + k * 3) % primaryProducts.length];
      let qty = pick.baseQty + ((day + k) % 3);
      if (pick.spikeRecent && day <= 7) {
        qty = Math.round(qty * 2.3);
      }
      const cust = customers[(day + k) % customers.length];
      const unitPrice = pick.prod.unitPrice;
      const lineTotal = Math.round(qty * unitPrice * 100) / 100;
      const taxAmount = Math.round(lineTotal * 0.08 * 100) / 100;
      const totalAmount = Math.round((lineTotal + taxAmount) * 100) / 100;
      const orderDate = daysAgo(day);
      const orderNumber = `SO-26-${soSeq++}`;

      salesOrdersToInsert.push({
        orderNumber,
        customerName: cust.name,
        customerEmail: cust.email,
        warehouse: pick.wh._id,
        items: [{ product: pick.prod._id, quantity: qty, unitPrice, lineTotal }],
        status: day > 3 ? 'Delivered' : day > 1 ? 'Shipped' : 'Confirmed',
        orderDate,
        subtotal: lineTotal,
        taxAmount,
        totalAmount,
        stockDeducted: true,
        notes: 'Standard fulfillment order',
        createdBy: staffUser._id,
        createdAt: orderDate,
        updatedAt: orderDate,
      });

      movementDocs.push({
        product: pick.prod._id,
        warehouse: pick.wh._id,
        type: 'SALE',
        quantityChange: -qty,
        previousQuantity: 100,
        newQuantity: Math.max(0, 100 - qty),
        reason: `Fulfillment for Sales Order ${orderNumber}`,
        referenceType: 'SalesOrder',
        referenceNumber: orderNumber,
        performedBy: staffUser._id,
        createdAt: orderDate,
      });
    }
  }

  // Add only 3 recent sales orders for PF-IOT-205 so it accurately flags limited historical data
  for (const day of [4, 2, 1]) {
    const prod = prodBySku['PF-IOT-205'];
    const orderNumber = `SO-26-${soSeq++}`;
    const lineTotal = prod.unitPrice;
    const taxAmount = Math.round(lineTotal * 0.08 * 100) / 100;
    salesOrdersToInsert.push({
      orderNumber,
      customerName: 'Meridian Freight Partners',
      customerEmail: 'supply@meridianfreight.com',
      warehouse: whWest._id,
      items: [{ product: prod._id, quantity: 1, unitPrice: prod.unitPrice, lineTotal }],
      status: 'Delivered',
      orderDate: daysAgo(day),
      subtotal: lineTotal,
      taxAmount,
      totalAmount: lineTotal + taxAmount,
      stockDeducted: true,
      notes: 'Early pilot deployment order',
      createdBy: staffUser._id,
      createdAt: daysAgo(day),
    });
  }

  // Add a few sales for excess-stock product PF-PKG-801
  for (const day of [35, 22, 10]) {
    const prod = prodBySku['PF-PKG-801'];
    const orderNumber = `SO-26-${soSeq++}`;
    const qty = 3;
    const lineTotal = qty * prod.unitPrice;
    const taxAmount = Math.round(lineTotal * 0.08 * 100) / 100;
    salesOrdersToInsert.push({
      orderNumber,
      customerName: 'Atlas Retail Fulfillment',
      customerEmail: 'inventory@atlasretail.com',
      warehouse: whEast._id,
      items: [{ product: prod._id, quantity: qty, unitPrice: prod.unitPrice, lineTotal }],
      status: 'Delivered',
      orderDate: daysAgo(day),
      subtotal: lineTotal,
      taxAmount,
      totalAmount: lineTotal + taxAmount,
      stockDeducted: true,
      createdBy: staffUser._id,
      createdAt: daysAgo(day),
    });
  }

  await SalesOrder.insertMany(salesOrdersToInsert);
  await StockMovement.insertMany(movementDocs);

  console.log('Seeding Purchase Orders...');
  await PurchaseOrder.create([
    {
      poNumber: 'PO-26-8001',
      supplier: supApex._id,
      warehouse: whEast._id,
      items: [
        {
          product: prodBySku['PF-SCN-101']._id,
          quantityOrdered: 50,
          quantityReceived: 50,
          unitCost: 315,
          lineTotal: 15750,
        },
      ],
      status: 'Received',
      orderDate: daysAgo(25),
      expectedDeliveryDate: daysAgo(20),
      actualDeliveryDate: daysAgo(20),
      subtotal: 15750,
      taxAmount: 0,
      shippingCost: 180,
      totalAmount: 15930,
      notes: 'Quarterly scanner restock delivered on time.',
      createdBy: managerUser._id,
      approvedBy: adminUser._id,
      approvedAt: daysAgo(24),
    },
    {
      poNumber: 'PO-26-8002',
      supplier: supNordic._id,
      warehouse: whEast._id,
      items: [
        {
          product: prodBySku['PF-PRT-102']._id,
          quantityOrdered: 25,
          quantityReceived: 0,
          unitCost: 410,
          lineTotal: 10250,
        },
      ],
      status: 'Ordered',
      orderDate: daysAgo(12),
      expectedDeliveryDate: daysAgo(3), // Intentionally overdue to trigger supplier delay risk!
      subtotal: 10250,
      taxAmount: 0,
      shippingCost: 220,
      totalAmount: 10470,
      notes: 'Delayed at regional freight terminal.',
      createdBy: managerUser._id,
      approvedBy: adminUser._id,
      approvedAt: daysAgo(11),
    },
    {
      poNumber: 'PO-26-8003',
      supplier: supApex._id,
      warehouse: whEast._id,
      items: [
        {
          product: prodBySku['PF-IOT-201']._id,
          quantityOrdered: 120,
          quantityReceived: 60,
          unitCost: 88,
          lineTotal: 10560,
        },
      ],
      status: 'Partially Received',
      orderDate: daysAgo(7),
      expectedDeliveryDate: daysAhead(2),
      subtotal: 10560,
      taxAmount: 0,
      shippingCost: 120,
      totalAmount: 10680,
      notes: 'First split shipment received; remaining 60 units in transit.',
      createdBy: managerUser._id,
      approvedBy: adminUser._id,
      approvedAt: daysAgo(6),
    },
    {
      poNumber: 'PO-26-8004',
      supplier: supVanguard._id,
      warehouse: whMidwest._id,
      items: [
        {
          product: prodBySku['PF-PWR-501']._id,
          quantityOrdered: 15,
          quantityReceived: 0,
          unitCost: 740,
          lineTotal: 11100,
        },
      ],
      status: 'Approved',
      orderDate: daysAgo(2),
      expectedDeliveryDate: daysAhead(6),
      subtotal: 11100,
      taxAmount: 0,
      shippingCost: 250,
      totalAmount: 11350,
      notes: 'Approved for Q4 backup power expansion.',
      createdBy: managerUser._id,
      approvedBy: adminUser._id,
      approvedAt: daysAgo(1),
    },
    {
      poNumber: 'PO-26-8005',
      supplier: supSwiftPack._id,
      warehouse: whCentral._id,
      items: [
        {
          product: prodBySku['PF-LBL-701']._id,
          quantityOrdered: 150,
          quantityReceived: 0,
          unitCost: 34,
          lineTotal: 5100,
        },
      ],
      status: 'Pending',
      orderDate: daysAgo(1),
      expectedDeliveryDate: daysAhead(4),
      subtotal: 5100,
      taxAmount: 0,
      shippingCost: 95,
      totalAmount: 5195,
      notes: 'Awaiting manager/admin approval.',
      createdBy: managerUser._id,
    },
  ]);

  console.log('Seeding Stock Transfers...');
  await StockTransfer.create([
    {
      transferNumber: 'TRF-26-4001',
      product: prodBySku['PF-SCN-101']._id,
      fromWarehouse: whEast._id,
      toWarehouse: whWest._id,
      quantity: 12,
      status: 'Completed',
      notes: 'Rebalancing scanner inventory for West Coast peak.',
      initiatedBy: managerUser._id,
      completedAt: daysAgo(4),
    },
    {
      transferNumber: 'TRF-26-4002',
      product: prodBySku['PF-NET-601']._id,
      fromWarehouse: whEast._id,
      toWarehouse: whWest._id,
      quantity: 8,
      status: 'Completed',
      notes: 'San Jose facility network upgrade.',
      initiatedBy: staffUser._id,
      completedAt: daysAgo(2),
    },
  ]);

  console.log('Running Demand Forecasting Engine on seeded sales data...');
  await recalculateForecasts();

  console.log('Generating Stock Alerts & Notifications...');
  for (const prod of products) {
    await checkProductStockThresholds(prod._id);
  }
  await createNotification({
    type: 'SUPPLIER_DELAY',
    severity: 'critical',
    title: 'Overdue PO: PO-26-8002 (Nordic Thermal)',
    message: 'PO-26-8002 is 3 days past expected delivery date. Low stock risk on Thermal Label Printer ZD621.',
    targetRoles: ['Admin', 'Manager'],
  });
  await createNotification({
    type: 'FORECAST_RISK',
    severity: 'warning',
    title: 'Demand Surge Detected: LoRaWAN IoT Sensor Node',
    message: '7-day moving average demand jumped >100% above 30-day baseline.',
    targetRoles: ['Admin', 'Manager'],
  });

  console.log('Seeding Recent Activity Log...');
  await Activity.create([
    {
      user: adminUser._id,
      userName: adminUser.name,
      action: 'APPROVE_PO',
      module: 'PurchaseOrders',
      description: 'Approved Purchase Order PO-26-8004 ($11,350.00)',
      createdAt: daysAgo(1),
    },
    {
      user: managerUser._id,
      userName: managerUser.name,
      action: 'STOCK_TRANSFER',
      module: 'Warehouses',
      description: 'Transferred 12 units of Zebra DS3678 from East Coast Hub to Pacific Coast Depot',
      createdAt: daysAgo(4),
    },
    {
      user: staffUser._id,
      userName: staffUser.name,
      action: 'RECEIVE_PO',
      module: 'PurchaseOrders',
      description: 'Recorded partial receipt (60 units) for PO-26-8003',
      createdAt: daysAgo(2),
    },
    {
      user: managerUser._id,
      userName: managerUser.name,
      action: 'RECALCULATE_FORECASTS',
      module: 'Forecasting',
      description: 'Updated 7/30/90-day moving average demand forecasts across 12 active SKUs',
      createdAt: daysAgo(0),
    },
  ]);

  console.log('Seed completed successfully!');
  await mongoose.disconnect();
};

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
