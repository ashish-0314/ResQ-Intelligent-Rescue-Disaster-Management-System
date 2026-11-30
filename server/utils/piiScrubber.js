/**
 * Scrubs personally identifiable information (phone numbers, email addresses,
 * Aadhaar/SSN-like digit sequences) before transmitting text to external AI APIs.
 */
function scrubPII(text = '') {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[REDACTED_EMAIL]')
    .replace(/(\+?\d[\d\s\-()]{7,15}\d)/g, '[REDACTED_PHONE]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[REDACTED_ID]');
}

module.exports = { scrubPII };
