/**
 * @file redis.config.js
 * @module config/redisConfig
 * @description Manages the shared Redis connection for the Elevra API.
 */

const { createClient } = require('redis');
const AppError = require('../errors/app-error');

const host = process.env.REDIS_HOST?.trim();
const rawPort = process.env.REDIS_PORT?.trim() || '6379';
const port = Number(rawPort);
const username = process.env.REDIS_USERNAME?.trim() || undefined;
const password = process.env.REDIS_PASSWORD || undefined;
const redisEnabled = Boolean(host);
const redisKeyPrefix = process.env.REDIS_KEY_PREFIX?.trim() || 'elevra';

if (redisEnabled && (!/^\d+$/.test(rawPort) || port < 1 || port > 65535)) {
  throw new Error('REDIS_PORT must be an integer between 1 and 65535.');
}

let client;
let connecting;

const getRedisClient = async () => {
  if (!redisEnabled) return null;

  if (!client) {
    client = createClient({
      username,
      password,
      disableOfflineQueue: true,
      socket: { host, port, connectTimeout: 3000, reconnectStrategy: false },
    });
    client.on('error', () => console.error('Redis connection error.'));
  }

  if (!client.isReady) {
    connecting ??= client.connect().finally(() => {
      connecting = undefined;
    });
    await connecting;
  }

  return client;
};

const sendRedisCommand = async (...args) => {
  const connection = await getRedisClient().catch(() => {
    throw new AppError('Redis connection unavailable.', 503);
  });
  if (!connection) throw new AppError('Redis is not configured.', 503);
  return connection.sendCommand(args);
};

const closeRedis = () => {
  if (client?.isOpen) client.destroy();
};

module.exports = {
  redisEnabled,
  redisKeyPrefix,
  getRedisClient,
  sendRedisCommand,
  closeRedis,
};
