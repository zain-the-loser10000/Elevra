/**
 * @file Request.util.jsx
 * @module redux/util/Request
 * @description The one place that talks to the backend. Throws `{ message, status, code }`.
 */

import CONFIG from '../config/Config.config';

let upgradeHandler = () => {};

/** Called whenever the server refuses something because the trial or plan has ended. */
export const onUpgradeRequired = handler => {
  upgradeHandler = handler;
};

export const request = async (
  path,
  method = 'GET',
  body,
  wait = CONFIG.REQUEST_TIMEOUT,
) => {
  const url = `${CONFIG.BACKEND_API_URL}${path}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), wait);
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
      message: controller.signal.aborted
        ? 'This is taking too long. Check your connection and try again.'
        : 'Cannot reach the server. Please check your connection.',
      status: 0,
    };
  } finally {
    clearTimeout(timeout);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (data.code === 'UPGRADE_REQUIRED') upgradeHandler();
    throw {
      message: data.message || 'Something went wrong. Please try again.',
      status: response.status,
      code: data.code,
      recoverUntil: data.recoverUntil,
      recoverAt: data.recoverAt,
    };
  }
  return data;
};
