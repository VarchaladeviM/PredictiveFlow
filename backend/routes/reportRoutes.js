const express = require('express');
const { getReport } = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('Admin', 'Manager'));
router.get('/', getReport);

module.exports = router;
