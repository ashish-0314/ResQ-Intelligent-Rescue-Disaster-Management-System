const mongoose = require('mongoose');
const env = require('./env');

let supportsTransactions = false;

async function connectDB(uriOverride) {
  const uri = uriOverride || env.mongoUri;
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);

  // Detect replica set / mongos capability for multi-document transactions
  try {
    const admin = conn.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  return conn;
}

function isTransactionSupported() {
  return supportsTransactions;
}

module.exports = { connectDB, isTransactionSupported };
