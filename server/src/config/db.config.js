/**
 * @file db.config.js
 * @module config/dbConfig
 * @description Manages the Elevra backend's MongoDB connection using Mongoose.
 */

const mongoose = require('mongoose');

let pendingConnection;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return;

  if (!pendingConnection) {
    mongoose.set('debug', process.env.NODE_ENV === 'development');
    pendingConnection = mongoose
      .connect(process.env.MONGODB_URI, {
        serverSelectionTimeoutMS: 15000,
        socketTimeoutMS: 45000,
      })
      .finally(() => {
        pendingConnection = undefined;
      });
  }
  await pendingConnection;
};

const closeDB = async () => {
  await mongoose.disconnect();
};

module.exports = { connectDB, closeDB };
