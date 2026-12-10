/**
 * @file polar.config.js
 * @module config/polarConfig
 * @description Minimal Polar (polar.sh) REST client. Plain fetch, so there is no SDK version to keep in step.
 */

const AppError = require('../errors/app-error');

const BASE_URLS = {
  production: 'https://api.polar.sh/v1',
  sandbox: 'https://sandbox-api.polar.sh/v1',
};
const REQUEST_TIMEOUT_MS = 15_000;

const baseUrl = () =>
  BASE_URLS[process.env.POLAR_SERVER === 'sandbox' ? 'sandbox' : 'production'];

/**
 * Calls the Polar API. Resolves with the parsed JSON body (null for 204).
 * Rejects with an error carrying `status` and Polar's `detail` when Polar answers with a non-2xx code.
 */
const polarRequest = async (method, path, body) => {
  const token = process.env.POLAR_ACCESS_TOKEN;
  if (!token) throw new AppError('Payments are not configured.', 503);

  const response = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const error = new Error(
      `Polar ${method} ${path} failed (${response.status})`
    );
    error.status = response.status;
    error.detail = data?.detail ?? data;
    throw error;
  }
  return data;
};

module.exports = { polarRequest };
