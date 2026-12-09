import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { prisma } from './lib/prisma';
import { errorHandler } from './middleware/errorHandler';
import categoriesRouter from './routes/categories';
import competitorsRouter from './routes/competitors';
import compareRouter from './routes/compare';
import researchRouter from './routes/research';
import opportunitiesRouter from './routes/opportunities';
import dashboardRouter from './routes/dashboard';
import extractRouter from './routes/extract';
import reportsRouter from './routes/reports';
import analyzeRouter from './routes/analyze';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      service: 'marketlens-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      service: 'marketlens-api',
      database: 'disconnected',
      message: error instanceof Error ? error.message : 'Database connection failed',
    });
  }
});

// Domain routes
app.use('/api', categoriesRouter);
app.use('/api', analyzeRouter);
app.use('/api/competitors', competitorsRouter);
app.use('/api/compare', compareRouter);
app.use('/api/research', researchRouter);
app.use('/api/opportunities', opportunitiesRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/extract-metadata', extractRouter);
app.use('/api/reports', reportsRouter);

// 404 fallback
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found', code: 'NOT_FOUND' });
});

app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`MarketLens API listening on http://localhost:${PORT}`);
  });
}

export default app;
