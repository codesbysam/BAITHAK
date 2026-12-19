const mongoose = require('mongoose');
const env = require('./env');

let retryTimer;
let stopping = false;
const usesMongo = Boolean(env.MONGO_URI);

function databaseStatus() {
  if (!usesMongo) return 'local';
  return mongoose.connection.readyState === 1 ? 'connected' : 'unavailable';
}

// Once configured, never silently write to a second store during a database outage.
function useMongoStore() {
  const state = databaseStatus();
  if (state === 'unavailable') {
    const err = new Error('Database temporarily unavailable. Please try again shortly.');
    err.statusCode = 503;
    throw err;
  }
  return state === 'connected';
}

mongoose.connection.on('error', () => console.warn('MongoDB connection error.'));
mongoose.connection.on('connected', () => console.log('Connected to MongoDB.'));

async function connectDB() {
  if (!usesMongo) {
    console.warn('No MongoDB URI configured. Using local file storage, which may be temporary.');
    return;
  }
  if (mongoose.connection.readyState !== 0 || retryTimer) return;
  stopping = false;
  try {
    await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 5000, bufferCommands: false });
  } catch {
    // Mongoose retries established connections, but not initial connection failures.
    if (stopping) return;
    console.warn('MongoDB connection failed. Retrying in 10 seconds.');
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void connectDB();
    }, 10000);
    retryTimer.unref();
  }
}

async function disconnectDB() {
  stopping = true;
  clearTimeout(retryTimer);
  retryTimer = undefined;
  await mongoose.disconnect();
}

module.exports = {
  databaseStatus,
  useMongoStore,
  connectDB,
  disconnectDB,
};
