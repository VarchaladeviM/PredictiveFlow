const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');

const getUsers = asyncHandler(async (req, res) => {
  const { search = '', role = '', status = '', page = 1, limit = 15 } = req.query;
  const query = {};

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
    ];
  }
  if (role) query.role = role;
  if (status === 'active') query.isActive = true;
  if (status === 'inactive') query.isActive = false;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [users, total] = await Promise.all([
    User.find(query)
      .populate('assignedWarehouses', 'name code')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    User.countDocuments(query),
  ]);

  sendResponse(res, 200, {
    data: users,
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).populate('assignedWarehouses', 'name code');
  if (!user) throw new AppError('User not found', 404);
  sendResponse(res, 200, { data: user });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, department, phone, isActive, assignedWarehouses } = req.body;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new AppError('A user with this email already exists.', 409);

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role: role || 'Staff',
    department: department || 'Operations',
    phone: phone || '',
    isActive: isActive !== undefined ? isActive : true,
    assignedWarehouses: assignedWarehouses || [],
  });

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'CREATE_USER',
    module: 'Users',
    description: `Created user ${user.name} (${user.role})`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 201, { message: 'User created successfully', data: user });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);

  const { name, email, role, department, phone, isActive, assignedWarehouses, password } = req.body;

  if (String(user._id) === String(req.user._id) && isActive === false) {
    throw new AppError('You cannot deactivate your own active administrator account.', 400);
  }

  if (email && email.toLowerCase() !== user.email) {
    const dup = await User.findOne({ email: email.toLowerCase() });
    if (dup) throw new AppError('Email is already in use by another user.', 409);
    user.email = email.toLowerCase();
  }

  if (name !== undefined) user.name = name;
  if (role !== undefined) user.role = role;
  if (department !== undefined) user.department = department;
  if (phone !== undefined) user.phone = phone;
  if (isActive !== undefined) user.isActive = isActive;
  if (assignedWarehouses !== undefined) user.assignedWarehouses = assignedWarehouses;
  if (password && password.length >= 6) user.password = password;

  await user.save();

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'UPDATE_USER',
    module: 'Users',
    description: `Updated user ${user.name} (${user.role}, active: ${user.isActive})`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 200, { message: 'User updated successfully', data: user });
});

const toggleUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);

  if (String(user._id) === String(req.user._id)) {
    throw new AppError('You cannot deactivate your own account.', 400);
  }

  user.isActive = !user.isActive;
  await user.save();

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: user.isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
    module: 'Users',
    description: `${user.isActive ? 'Activated' : 'Deactivated'} user ${user.name}`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 200, {
    message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
    data: user,
  });
});

const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('User not found', 404);
  if (String(user._id) === String(req.user._id)) {
    throw new AppError('You cannot delete your own account.', 400);
  }

  await User.findByIdAndDelete(req.params.id);

  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'DELETE_USER',
    module: 'Users',
    description: `Deleted user ${user.name} (${user.email})`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 200, { message: 'User deleted successfully' });
});

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
};
