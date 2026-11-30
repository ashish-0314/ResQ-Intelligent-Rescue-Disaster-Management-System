const crypto = require('crypto');

function generateCode(prefix) {
  const year = new Date().getFullYear();
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const seq = String(Date.now()).slice(-4);
  return `${prefix}-${year}-${seq}${rand}`;
}

function generateEmergencyId() {
  return generateCode('RESQ');
}

module.exports = { generateCode, generateEmergencyId };
