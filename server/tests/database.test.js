const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { connectDB, disconnectDB, databaseStatus } = require('../src/config/db');
const { UserStore } = require('../src/models/storeAdapter');

jest.mock('../src/config/env', () => ({
  ...jest.requireActual('../src/config/env'), MONGO_URI: 'mongodb://127.0.0.1:27017/testing',
}));

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('a configured outage returns 503 without creating a second local account store', async () => {
  expect(databaseStatus()).toBe('unavailable');
  await request(app).get('/api/v1/ready').expect(503, { database: 'unavailable' });
  await request(app).post('/api/v1/auth/register').send({
    name: 'Test', email: 'test@example.com', password: 'this is a long phrase',
  }).expect(503);
  await expect(UserStore.findOne({ email: 'test@example.com' })).rejects.toMatchObject({ statusCode: 503 });
});

test('a healthy connection reports ready without exposing the URI', async () => {
  const previous = mongoose.connection.readyState;
  try {
    mongoose.connection.readyState = mongoose.STATES.connected;
    await request(app).get('/api/v1/ready').expect(200, { database: 'connected' });
  } finally {
    mongoose.connection.readyState = previous;
  }
});

test('retry startup after a failed connection and cancel retries on shutdown', async () => {
  jest.useFakeTimers();
  const connect = jest.spyOn(mongoose, 'connect').mockRejectedValue(new Error('offline'));
  jest.spyOn(mongoose, 'disconnect').mockResolvedValue();
  await connectDB();
  await jest.advanceTimersByTimeAsync(10000);
  expect(connect).toHaveBeenCalledTimes(2);
  await disconnectDB();
  await jest.advanceTimersByTimeAsync(20000);
  expect(connect).toHaveBeenCalledTimes(2);
});
