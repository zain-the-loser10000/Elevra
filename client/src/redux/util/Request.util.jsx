/**
 * @file Request.util.jsx
 * @module redux/util/Request
 * @description The one place that talks to the backend. Throws `{ message, status }`.
 */

import CONFIG from '../config/Config.config';

export const request = async (path, method = 'GET', body) => {
  const url = `${CONFIG.BACKEND_API_URL}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT);
  let response;

  // Never log the body: it carries passwords and one-time codes.
  if (__DEV__) console.log(`[api] ${method} ${url}`);

  try {
    response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: controller.signal,
      credentials: 'include', // Sends the httpOnly session cookie.
    });
  } catch {
    throw {
      message: 'Cannot reach the server. Please check your connection.',
      status: 0,
    };
  } finally {
    clearTimeout(timeout);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw {
      message: data.message || 'Something went wrong. Please try again.',
      status: response.status,
    };
  }
  return data;
};
