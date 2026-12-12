const mongoose = require('mongoose');
const { isTransactionSupported } = require('../config/db');

/**
 * Runs a database operation inside a MongoDB transaction when running on a replica set,
 * and falls back gracefully on standalone MongoDB instances while keeping session-aware APIs clean.
 */
const runWithTransaction = async (work) => {
  if (!isTransactionSupported()) {
    return work(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

module.exports = { runWithTransaction };
