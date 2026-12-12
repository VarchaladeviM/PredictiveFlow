const express = require('express');
const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
} = require('../controllers/userController');
const { protect, authorize } = require('../middleware/authMiddleware');
const validate = require('../middleware/validateMiddleware');
const { userCreateValidator } = require('../validators');

const router = express.Router();

router.use(protect, authorize('Admin'));

router.route('/').get(getUsers).post(userCreateValidator, validate, createUser);
router.route('/:id').get(getUserById).put(updateUser).delete(deleteUser);
router.patch('/:id/toggle-status', toggleUserStatus);

module.exports = router;
