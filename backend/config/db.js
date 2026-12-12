const mongoose = require('mongoose');

let supportsTransactions = false;

const detectTransactionSupport = async () => {
  try {
    const adminDb = mongoose.connection.db.admin();
    const hello = await adminDb.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch (err) {
    supportsTransactions = false;
  }
};

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/predictiveflow';
  const conn = await mongoose.connect(uri);
  await detectTransactionSupport();
  console.log(
    `MongoDB Connected: ${conn.connection.host}/${conn.connection.name} (Transactions: ${
      supportsTransactions ? 'ReplicaSet Enabled' : 'Standalone Safe Mode'
    })`
  );
  return conn;
};

const isTransactionSupported = () => supportsTransactions;

module.exports = {
  connectDB,
  isTransactionSupported,
};
