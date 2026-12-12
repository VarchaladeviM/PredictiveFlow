# PredictiveFlow

**AI-Powered Supply Chain & Inventory Management System (MERN Stack)**

PredictiveFlow is an enterprise-grade supply chain, multi-warehouse inventory, procurement, sales fulfillment, and predictive demand forecasting platform built entirely on the MERN stack (**MongoDB, Express.js, React.js, Node.js**).

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Core Features](#core-features)
3. [Technology Stack](#technology-stack)
4. [Folder Structure](#folder-structure)
5. [Prerequisites](#prerequisites)
6. [MongoDB Setup](#mongodb-setup)
7. [Environment Variables](#environment-variables)
8. [Installation Steps](#installation-steps)
9. [Running the Application](#running-the-application)
10. [Demo Credentials](#demo-credentials)
11. [Database Collections](#database-collections)
12. [API Overview](#api-overview)
13. [Demand Forecasting Algorithm](#demand-forecasting-algorithm)

---

## Project Overview

Traditional inventory tools only track historical stock levels after problems occur. PredictiveFlow combines real-time warehouse stock operations with statistical time-series forecasting, automated risk scoring, and supplier-aware smart reorder recommendations.

Every stock-changing workflow—sales order fulfillment, purchase order receiving, manual cycle-count adjustments, and inter-warehouse stock transfers—is validated server-side, recorded in an immutable `StockMovement` ledger, evaluated against product reorder thresholds, and persisted in MongoDB.

---

## Core Features

- **Executive Dashboard:** Live KPIs (total products, inventory valuation, active suppliers, purchase orders, low/out-of-stock counts, pending orders, predicted demand totals), 6-month revenue trend chart, 14-day inbound/outbound movement chart, critical alerts, and activity feed.
- **Role-Based Access Control (RBAC):** JWT authentication + `bcryptjs` password hashing across **Admin**, **Manager**, and **Staff** roles.
- **Product Management:** Complete CRUD, SKU uniqueness enforcement, category & status filtering, reorder thresholds, and product detail views with warehouse breakdown.
- **Inventory Control:** Multi-warehouse stock tracking, Add/Remove/Reconcile stock modal, low-stock and out-of-stock identification, and complete movement audit history.
- **Supplier Management:** Vendor directory, contact management, lead times, delivery history, and dynamic reliability & on-time delivery scoring.
- **Purchase Order Workflow:** Full lifecycle (`Pending` -> `Approved` -> `Ordered` -> `Partially Received` -> `Received` / `Cancelled`) with partial/full stock receiving that automatically updates inventory and supplier delivery metrics.
- **Sales Order Management:** Customer order creation with warehouse stock validation (prevents overselling), status progression, and automatic stock restoration on cancellation.
- **Warehouse & Stock Transfers:** Capacity utilization tracking, facility-level stock inspection, and atomic inter-warehouse stock transfers with full transfer history.
- **Demand Forecasting Engine:** Backend JavaScript time-series engine computing 7-day, 30-day, and 90-day forecasts, backtesting metrics (MAE & MAPE), trend direction, and honest limited-data warnings.
- **Risk Prediction & Alerts:** Automated detection of stock shortages, reorder proximity, excess inventory, unusual demand spikes, and overdue supplier deliveries (`Low`, `Medium`, `High`, `Critical`).
- **Smart Reorder Recommendations:** Replenishment quantity calculation using current stock, incoming POs, reorder levels, 30-day demand forecast, safety buffer, and top-performing supplier selection—with 1-click Purchase Order creation.
- **Reports & Analytics:** 6 analytical reports (Inventory, Sales, Suppliers, Purchases, Movements, Forecasts) with date range filters, charts, and CSV export.
- **Notification Center:** Unread badge tracking, alert filtering, mark-as-read, mark-all-read, and deletion.
- **User Management, Profile & Settings:** Admin user CRUD, role assignment, account activation/deactivation, password updates, and Light/Dark theme persistence.

---

## Technology Stack

### Frontend
- **React.js 18** + **Vite**
- **JavaScript (ES2022+)**
- **React Router v6**
- **Axios** (interceptors for JWT & global error handling)
- **Recharts** (Area, Bar, and Composed forecast charts)
- **Lucide React** (enterprise iconography)
- **CSS3** (custom CSS variables with Light & Dark themes)

### Backend
- **Node.js** + **Express.js**
- **Mongoose ODM** + **MongoDB**
- **JWT (`jsonwebtoken`)** & **`bcryptjs`**
- **`express-validator`**, **`helmet`**, **`cors`**, **`morgan`**

---

## Folder Structure

```text
PredictiveFlow/
├── backend/
│   ├── config/             # MongoDB connection & replica-set transaction detection
│   ├── controllers/        # Express route handlers per domain
│   ├── middleware/         # JWT protect, RBAC authorize, validation, error handler
│   ├── models/             # 12 Mongoose schemas with indexes & validation
│   ├── routes/             # Modular REST API route definitions
│   ├── services/           # Forecasting, risk analysis, reorder, inventory & alerts
│   ├── utils/              # AppError, asyncHandler, transaction helper, seed.js
│   ├── validators/         # Express-validator input rules
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── assets/         # Brand SVG logo
│   │   ├── components/     # Sidebar, Navbar, DataTable, Modal, ConfirmDialog, etc.
│   │   ├── context/        # AuthContext, ThemeContext, ToastContext
│   │   ├── hooks/          # useAuth, useTheme, useToast
│   │   ├── layouts/        # DashboardLayout shell
│   │   ├── pages/          # 16 full-featured application pages
│   │   ├── services/       # Axios instance & domain API endpoint wrappers
│   │   ├── styles/         # Enterprise CSS design system (Light & Dark themes)
│   │   ├── utils/          # Currency, date, and status formatters
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ (tested on v24.x)
- **npm** v9+
- **MongoDB** v6.0+ or v7.0+ / v8.x (local `mongod` service or MongoDB Atlas cluster)

---

## MongoDB Setup

1. Install **MongoDB Community Server** (or create a free MongoDB Atlas cluster).
2. Ensure the MongoDB service is running on `mongodb://127.0.0.1:27017` (or copy your Atlas connection URI).
3. Collections and indexes are automatically created by Mongoose when the backend starts or when running the seed script.

> **Note on Transactions:** `backend/utils/transaction.js` automatically uses MongoDB multi-document ACID sessions (`session.withTransaction`) when connected to a Replica Set or MongoDB Atlas, and safely falls back to conditional atomic updates (`quantity: { $gte: required }`) on standalone local `mongod` instances.

---

## Environment Variables

### Backend (`backend/.env`)
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/predictiveflow
JWT_SECRET=predictiveflow_super_secret_jwt_key_change_in_production_2026
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
ALLOW_SELF_REGISTRATION=true
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api
```

---

## Installation Steps

1. **Install Backend Dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Install Frontend Dependencies:**
   ```bash
   cd ../frontend
   npm install
   ```

3. **Seed Realistic Sample Data (Recommended):**
   From `backend/`:
   ```bash
   npm run seed
   ```
   This populates users, 4 warehouses, 5 suppliers, 12 products, multi-warehouse inventory, ~50 days of historical sales orders, purchase orders across all lifecycle statuses, stock movements, transfers, notifications, activities, and computed forecasts.

---

## Running the Application

Open two terminal windows:

1. **Start Backend API Server:**
   ```bash
   cd backend
   npm run dev
   ```
   Backend runs at `http://localhost:5000` (health check: `GET /api/health`).

2. **Start Frontend Development Server:**
   ```bash
   cd frontend
   npm run dev
   ```
   Frontend runs at `http://localhost:5173`.

---

## Demo Credentials

The seed script creates the following accounts (all passwords hashed with `bcryptjs`):

| Role | Name | Email | Password | Permissions |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Elena Vance | `admin@predictiveflow.com` | `Admin@123` | Full access including User Management |
| **Manager** | Marcus Sterling | `manager@predictiveflow.com` | `Manager@123` | Products, Inventory, Suppliers, POs, Sales, Warehouses, Forecasts, Reports |
| **Staff** | Priya Nair | `staff@predictiveflow.com` | `Staff@123` | Operational views, Stock Adjustments, Transfers, Sales Orders, PO Receipts |

---

## Database Collections

1. `users` — Accounts, hashed passwords, RBAC roles, preferences, assigned warehouses.
2. `products` — Master SKU catalog, pricing, reorder & optimal stock levels, preferred supplier.
3. `suppliers` — Vendor contacts, lead times, on-time delivery & reliability metrics.
4. `warehouses` — Facility details, capacity, manager assignments.
5. `inventories` — Unique `(product, warehouse)` stock quantities and bin locations.
6. `stockmovements` — Immutable ledger of every stock `IN`, `OUT`, `ADJUSTMENT`, `SALE`, `PURCHASE_RECEIPT`, `TRANSFER_IN`, `TRANSFER_OUT`, and `RETURN`.
7. `purchaseorders` — Supplier procurement orders, line items, approval metadata, and receiving history.
8. `salesorders` — Customer orders, fulfillment warehouse, line items, and stock deduction state.
9. `forecasts` — Computed product-wise demand metrics, 7/30/90-day forecasts, backtest accuracy, and daily time series.
10. `notifications` — Role-targeted low-stock, out-of-stock, PO, delay, and risk alerts.
11. `activities` — Audit trail of user actions across modules.
12. `stocktransfers` — Inter-warehouse transfer records and completion timestamps.

---

## API Overview

All endpoints are prefixed with `/api`:

| Module | Endpoints | Auth / Roles |
| :--- | :--- | :--- |
| **Auth** | `POST /auth/login`, `POST /auth/register`, `POST /auth/logout`, `GET /auth/me`, `PUT /auth/profile`, `PUT /auth/change-password` | Public (`login`/`register`) / Authenticated |
| **Dashboard** | `GET /dashboard` | Authenticated |
| **Products** | `GET /products`, `GET /products/:id`, `POST /products`, `PUT /products/:id`, `DELETE /products/:id` | Read: All / Write: Admin, Manager |
| **Inventory** | `GET /inventory`, `GET /inventory/movements`, `POST /inventory/adjust` | All Authenticated |
| **Suppliers** | `GET /suppliers`, `GET /suppliers/:id`, `POST /suppliers`, `PUT /suppliers/:id`, `DELETE /suppliers/:id` | Read: All / Write: Admin, Manager |
| **Warehouses** | `GET /warehouses`, `GET /warehouses/:id`, `POST /warehouses`, `PUT /warehouses/:id`, `DELETE /warehouses/:id`, `POST /warehouses/transfer`, `GET /warehouses/transfers/history` | Transfers: All / CRUD: Admin, Manager |
| **Purchase Orders** | `GET /purchase-orders`, `GET /purchase-orders/:id`, `POST /purchase-orders`, `PUT /purchase-orders/:id`, `PATCH /purchase-orders/:id/status`, `POST /purchase-orders/:id/receive`, `DELETE /purchase-orders/:id` | Receive: All / Manage: Admin, Manager |
| **Sales Orders** | `GET /sales-orders`, `GET /sales-orders/:id`, `POST /sales-orders`, `PUT /sales-orders/:id`, `DELETE /sales-orders/:id` | Create/Update: All / Delete: Admin, Manager |
| **Forecasting** | `GET /forecasts`, `GET /forecasts/product/:productId`, `POST /forecasts/recalculate` | Read: All / Recalculate: Admin, Manager |
| **Intelligence** | `GET /intelligence/risks`, `GET /intelligence/reorder-recommendations`, `POST /intelligence/reorder-recommendations/create-po` | Risks & Recs: All / Create PO: Admin, Manager |
| **Reports** | `GET /reports?type=inventory|sales|suppliers|purchases|movements|forecasts&format=json|csv` | Admin, Manager |
| **Notifications** | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `DELETE /notifications/:id` | All Authenticated |
| **Users** | `GET /users`, `POST /users`, `PUT /users/:id`, `PATCH /users/:id/toggle-status`, `DELETE /users/:id` | Admin Only |

---

## Demand Forecasting Algorithm

The forecasting engine (`backend/services/forecastService.js`) runs entirely in Node.js using live `SalesOrder` records:

1. **Contiguous Time-Series Construction:**
   - Queries non-cancelled, non-draft `SalesOrder` records over the trailing 180 days for each active product.
   - Aggregates units sold per UTC calendar day (`YYYY-MM-DD`) and zero-fills days with no orders between the first sale date and today.

2. **Multi-Window Moving Averages:**
   - Computes 7-day (`SMA_7`), 30-day (`SMA_30`), and 90-day (`SMA_90`) Simple Moving Averages.
   - Computes a **Weighted Moving Average (WMA)** baseline:
     - When `>= 30` days of history exist: `0.50 * SMA_7 + 0.30 * SMA_30 + 0.20 * SMA_90`
     - When `7–29` days exist: `0.65 * SMA_7 + 0.35 * AvgDaily`
     - Otherwise: overall daily mean.

3. **Dampened Linear Trend Regression:**
   - Fits an Ordinary Least Squares (OLS) linear slope over the most recent up to 30 days to determine `Increasing`, `Stable`, or `Decreasing` trend direction.
   - Applies exponential decay (`exp(-day / 45)`) and slope clamping when projecting 7-day, 30-day, and 90-day demand totals so short-term noise does not over-extrapolate long-range horizons.

4. **Historical Backtesting & Honest Confidence Scoring:**
   - Compares actual daily sales against rolling 7-day predictions to report real **MAE** (Mean Absolute Error) and **MAPE** (Mean Absolute Percentage Error).
   - Flags products with `< 14` days of history or `< 5` orders with `isLimitedData: true` and `confidenceLevel: 'Low'`, surfacing a clear notice in the UI instead of fabricating high confidence.
