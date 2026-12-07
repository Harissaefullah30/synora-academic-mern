import mongoose from 'mongoose';
import { createApp } from '../src/app.js';

const app = createApp();

let connection = global.__mongooseConn;
if (!connection) {
  connection = global.__mongooseConn = { promise: null };
}

export default async function handler(req, res) {
  if (!connection.promise) {
    connection.promise = mongoose.connect(process.env.MONGODB_URI, {
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000
    });
  }
  try {
    await connection.promise;
  } catch (err) {
    connection.promise = null;
    console.error('Gagal konek MongoDB:', err.message);
    return res.status(500).json({ message: 'Database tidak dapat dihubungi' });
  }
  return app(req, res);
}
