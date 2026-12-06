const mongoose = require('mongoose');
const User = require('../models/User');
const Employee = require('../models/Employee');

mongoose.set('bufferTimeoutMS', 8000);
let connectionPromise;

async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI must be configured');
  }
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri, {
      dbName: 'comp3123_assignment2',
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10
    }).then(async () => {
      // Unique indexes must be ready before accepting signup requests.
      await User.init();
      await Employee.init();
      return mongoose.connection;
    }).catch((error) => {
      connectionPromise = undefined;
      throw error;
    });
  }
  return connectionPromise;
}

mongoose.connection.on('disconnected', () => {
  connectionPromise = undefined;
});

module.exports = { connectDatabase };
