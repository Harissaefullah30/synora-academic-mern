import express from 'express';
import cors from 'cors';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import coursesRoutes from './routes/coursesRoutes.js';
import usersRoutes from './routes/usersRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import financeRoutes from './routes/financeRoutes.js';
import libraryRoutes from './routes/libraryRoutes.js';
import memoriesRoutes from './routes/memoriesRoutes.js';
import communicationRoutes from './routes/communicationRoutes.js';
import classSpinRoutes from './routes/classSpinRoutes.js';
import tugasRoutes from './routes/tugasRoutes.js';
import pmbRoutes from './routes/pmbRoutes.js';
import pmbPortalRoutes from './routes/pmbPortalRoutes.js';

export function createApp() {
  const app = express();

  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin.split(',').map((item) => item.trim())
    })
  );
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'SYNORA Academic API' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/pmb', pmbRoutes);
  app.use('/api/pmb', pmbPortalRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/events', calendarRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/finance', financeRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/memories', memoriesRoutes);
  app.use('/api/chat', communicationRoutes);
  app.use('/api/class-spin', classSpinRoutes);
  app.use('/api', dashboardRoutes);
  app.use('/api', coursesRoutes);
  app.use('/api/tugas', tugasRoutes);

  app.use((_req, res) => {
    res.status(404).json({ message: 'Endpoint tidak ditemukan' });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ message: 'Format JSON pada request body tidak valid' });
    }

    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({
        message: errors[0] || 'Data tidak valid',
        errors
      });
    }

    if (err.name === 'CastError') {
      return res.status(400).json({
        message: `Nilai untuk field '${err.path}' tidak valid`
      });
    }

    const status = err.statusCode || 500;
    const message = status >= 500 ? 'Terjadi kesalahan pada server' : err.message;
    if (status >= 500) {
      console.error('[Server Error]', err);
    }
    res.status(status).json({ message });
  });

  return app;
}
