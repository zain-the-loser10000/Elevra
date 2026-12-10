/**
 * @file polar-webhook.helper.js
 * @module helpers/polarWebhookHelper
 * @description Verifies Polar webhook deliveries (Standard Webhooks: webhook-id / webhook-timestamp / webhook-signature).
 */

const crypto = require('crypto');

const TOLERANCE_SECONDS = 5 * 60;

/** Polar signs with the secret either as the raw string (original scheme) or base64-decoded (Standard Webhooks). */
const signingKeys = (secret) => {
  const keys = [Buffer.from(secret, 'utf8')];
  const decoded = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  if (decoded.length) keys.push(decoded);
  return keys;
};

/**
 * @param {Buffer|string} rawBody The exact bytes Polar sent.
 * @param {object} headers Express request headers.
 * @param {string} secret The endpoint's signing secret.
 * @returns {object} The parsed event ({ type, data, ... }).
 * @throws {Error} when the signature, timestamp or payload is invalid.
 */
exports.verifyPolarWebhook = (rawBody, headers, secret, now = Date.now()) => {
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const signatureHeader = headers['webhook-signature'];
  if (
    !secret ||
    !id ||
    !timestamp ||
    !signatureHeader ||
    !Buffer.isBuffer(rawBody)
  ) {
    throw new Error('Missing webhook headers or secret.');
  }
  if (Math.abs(now / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) {
    throw new Error('Webhook timestamp outside the allowed window.');
  }

  const signed = `${id}.${timestamp}.${rawBody.toString('utf8')}`;
  const received = signatureHeader
    .split(' ')
    .map((part) => part.split(',')[1])
    .filter(Boolean)
    .map((signature) => Buffer.from(signature, 'base64'));

  const valid = signingKeys(secret).some((key) => {
    const expected = crypto.createHmac('sha256', key).update(signed).digest();
    return received.some(
      (sig) =>
        sig.length === expected.length && crypto.timingSafeEqual(sig, expected)
    );
  });
  if (!valid) throw new Error('Webhook signature mismatch.');

  return JSON.parse(rawBody.toString('utf8'));
};
