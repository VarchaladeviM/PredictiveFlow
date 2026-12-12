const express = require('express');
const {
  login,
  register,
  logout,
  getMe,
  updateProfile,
  changePassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { loginValidator, registerValidator } = require('../validators');

const router = express.Router();

router.post('/login', loginValidator, validate, login);
router.post('/register', registerValidator, validate, register);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.put('/change-password', protect, changePassword);

module.exports = router;
