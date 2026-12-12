const sendResponse = (res, statusCode, { message = 'Success', data = null, meta = null } = {}) => {
  const payload = {
    success: statusCode >= 200 && statusCode < 400,
    message,
  };
  if (data !== null && data !== undefined) {
    payload.data = data;
  }
  if (meta !== null && meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

module.exports = { sendResponse };
