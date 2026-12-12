const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');
const { logActivity } = require('../services/activityService');

const signToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401);
  }
  if (!user.isActive) {
    throw new AppError('Your account is deactivated. Contact your system administrator.', 403);
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const token = signToken(user);

  await logActivity({
    user: user._id,
    userName: user.name,
    action: 'LOGIN',
    module: 'Auth',
    description: `${user.name} (${user.role}) logged into PredictiveFlow`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 200, {
    message: 'Login successful',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

const register = asyncHandler(async (req, res) => {
  if (process.env.ALLOW_SELF_REGISTRATION === 'false') {
    throw new AppError('Public registration is disabled. Ask an Admin to create your account.', 403);
  }

  const { name, email, password, department, phone } = req.body;
  const exists = await User.findOne({ email: email.toLowerCase() });
  if (exists) {
    throw new AppError('An account with this email already exists.', 409);
  }

  // Controlled registration: self-registered accounts always start as Staff
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password,
    role: 'Staff',
    department: department || 'Operations',
    phone: phone || '',
    isActive: true,
  });

  const token = signToken(user);

  await logActivity({
    user: user._id,
    userName: user.name,
    action: 'REGISTER',
    module: 'Auth',
    description: `New Staff account registered: ${user.email}`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 201, {
    message: 'Account registered successfully',
    data: {
      token,
      user: user.toJSON(),
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  await logActivity({
    user: req.user._id,
    userName: req.user.name,
    action: 'LOGOUT',
    module: 'Auth',
    description: `${req.user.name} logged out`,
    entityType: 'User',
    entityId: req.user._id,
  });

  sendResponse(res, 200, { message: 'Logged out successfully' });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('assignedWarehouses', 'name code');
  sendResponse(res, 200, { data: user });
});

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, department, preferences } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw new AppError('User not found', 404);

  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (department !== undefined) user.department = department;
  if (preferences) {
    user.preferences = {
      ...user.preferences.toObject(),
      ...preferences,
    };
  }

  await user.save();

  await logActivity({
    user: user._id,
    userName: user.name,
    action: 'UPDATE_PROFILE',
    module: 'Auth',
    description: `${user.name} updated profile settings`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 200, { message: 'Profile updated successfully', data: user });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    throw new AppError('Provide current password and a new password of at least 6 characters.', 400);
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect.', 400);
  }

  user.password = newPassword;
  await user.save();

  await logActivity({
    user: user._id,
    userName: user.name,
    action: 'CHANGE_PASSWORD',
    module: 'Auth',
    description: `${user.name} changed account password`,
    entityType: 'User',
    entityId: user._id,
  });

  sendResponse(res, 200, { message: 'Password updated successfully' });
});

module.exports = {
  login,
  register,
  logout,
  getMe,
  updateProfile,
  changePassword,
};
