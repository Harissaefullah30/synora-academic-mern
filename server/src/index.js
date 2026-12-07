import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT) || 5000;
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('Error: MONGODB_URI belum diatur di file .env');
  process.exit(1);
}

async function startServer() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Terhubung ke MongoDB');

    const app = createApp();
    app.listen(PORT, () => {
      console.log(`Server SYNORA Academic berjalan di http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Gagal menghubungkan ke MongoDB:', err.message);
    process.exit(1);
  }
}

startServer();
