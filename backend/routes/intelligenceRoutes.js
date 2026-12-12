const express = require('express');
const {
  getRiskAnalysis,
  getReorderRecommendations,
  createPOFromRecommendation,
} = require('../controllers/intelligenceController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/risks', getRiskAnalysis);
router.get('/reorder-recommendations', getReorderRecommendations);
router.post(
  '/reorder-recommendations/create-po',
  authorize('Admin', 'Manager'),
  createPOFromRecommendation
);

module.exports = router;
