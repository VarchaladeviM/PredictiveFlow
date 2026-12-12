const Notification = require('../models/Notification');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { sendResponse } = require('../utils/apiResponse');

const getNotifications = asyncHandler(async (req, res) => {
  const { type = '', isRead = '', page = 1, limit = 25 } = req.query;
  const query = {
    $or: [{ targetRoles: req.user.role }, { targetRoles: { $size: 0 } }],
  };

  if (type) query.type = type;
  if (isRead === 'true') query.isRead = true;
  if (isRead === 'false') query.isRead = false;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.max(1, Math.min(100, Number(limit)));
  const skip = (pageNum - 1) * limitNum;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Notification.countDocuments(query),
    Notification.countDocuments({
      $or: [{ targetRoles: req.user.role }, { targetRoles: { $size: 0 } }],
      isRead: false,
    }),
  ]);

  sendResponse(res, 200, {
    data: notifications,
    meta: {
      total,
      unreadCount,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findById(req.params.id);
  if (!notification) throw new AppError('Notification not found', 404);

  notification.isRead = true;
  if (!notification.readBy.includes(req.user._id)) {
    notification.readBy.push(req.user._id);
  }
  await notification.save();

  sendResponse(res, 200, { message: 'Notification marked as read', data: notification });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    {
      $or: [{ targetRoles: req.user.role }, { targetRoles: { $size: 0 } }],
      isRead: false,
    },
    {
      $set: { isRead: true },
      $addToSet: { readBy: req.user._id },
    }
  );

  sendResponse(res, 200, { message: 'All notifications marked as read' });
});

const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findByIdAndDelete(req.params.id);
  if (!notification) throw new AppError('Notification not found', 404);
  sendResponse(res, 200, { message: 'Notification deleted successfully' });
});

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
