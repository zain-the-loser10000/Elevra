/**
 * @file session.helper.js
 * @module helpers/sessionHelper
 * @description Reads the session token from a request and manages the session cookie.
 */

const { SESSION_TTL_SECONDS } = require('../config/auth.config');

const SESSION_COOKIE = 'accessToken';

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  path: '/',
});

/** Bearer header (mobile app) first, then the httpOnly cookie (web). */
const getSessionToken = (req) => {
  const header = req.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  const cookie = req.cookies?.[SESSION_COOKIE];
  return typeof cookie === 'string' ? cookie : null;
};

const setSessionCookie = (res, token) =>
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_TTL_SECONDS * 1000 });

const clearSessionCookie = (res) => res.clearCookie(SESSION_COOKIE, cookieOptions());

module.exports = { getSessionToken, setSessionCookie, clearSessionCookie };
