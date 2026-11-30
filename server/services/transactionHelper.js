const mongoose = require('mongoose');
const { isTransactionSupported } = require('../config/db');

/**
 * Runs an operation inside a MongoDB ACID transaction when supported by the
 * connected replica set / mongos topology. On standalone instances, executes
 * directly with session = null while relying on atomic conditional updates.
 */
async function runWithOptionalTransaction(workFn) {
  if (!isTransactionSupported()) {
    return workFn(null);
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { runWithOptionalTransaction };
