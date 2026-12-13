/**
 * @file google-play.config.js
 * @module config/googlePlayConfig
 * @description Calls to the Google Play Developer API, signed with a service account that has
 * access to the app in Play Console.
 */

const { GoogleAuth } = require('google-auth-library');
const AppError = require('../errors/app-error');

const PACKAGE_NAME = process.env.GOOGLE_PLAY_PACKAGE_NAME || 'com.elevra.app';
const BASE_URL = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE_NAME}/purchases`;
const REQUEST_TIMEOUT_MS = 15_000;

let auth;

const playRequest = async (path, method = 'GET') => {
  const json = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON;
  if (!json) throw new AppError('Payments are not configured.', 503);
  auth ??= new GoogleAuth({
    credentials: JSON.parse(json),
    scopes: ['https://www.googleapis.com/auth/androidpublisher'],
  });

  const response = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${await auth.getAccessToken()}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new AppError(
      'Google Play could not confirm the purchase. Please try again later.',
      502
    );
    error.providerStatus = response.status;
    console.error('❌ [Play] Request failed:', response.status, data?.error?.message);
    throw error;
  }
  return data;
};

const getPlaySubscription = (token) =>
  playRequest(`/subscriptionsv2/tokens/${encodeURIComponent(token)}`);

// An unacknowledged purchase is refunded by Google after three days.
const acknowledgePlaySubscription = (productId, token) =>
  playRequest(
    `/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}:acknowledge`,
    'POST'
  );

const cancelPlaySubscription = (productId, token) =>
  playRequest(
    `/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}:cancel`,
    'POST'
  );

module.exports = {
  cancelPlaySubscription,
  PACKAGE_NAME,
  getPlaySubscription,
  acknowledgePlaySubscription,
};
