const Activity = require('../models/Activity');

const logActivity = async (
  { user, userName, action, module, description, entityType = '', entityId = null, metadata = {} },
  session = null
) => {
  try {
    const doc = {
      user: user?._id || user || null,
      userName: userName || user?.name || 'System',
      action,
      module,
      description,
      entityType,
      entityId,
      metadata,
    };
    if (session) {
      await Activity.create([doc], { session });
    } else {
      await Activity.create(doc);
    }
  } catch (err) {
    // Activity logging should not break primary business transactions
    console.error('Activity logging error:', err.message);
  }
};

module.exports = { logActivity };
