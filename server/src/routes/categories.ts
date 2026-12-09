import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const namedTaxonomySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  description: z.string().trim().max(500).optional().nullable(),
});

const technologySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  category: z.string().trim().max(80).optional().nullable(),
});

const uuidParam = z.string().uuid('Invalid UUID identifier');

// Aggregated overview of all taxonomy types with live PostgreSQL record counts
router.get('/categories/summary', async (_req, res, next) => {
  try {
    const [industries, serviceCategories, technologies, trendTags] = await Promise.all([
      prisma.industry.findMany({
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { competitors: true, researchNotes: true, opportunities: true },
          },
        },
      }),
      prisma.serviceCategory.findMany({
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { competitors: true, researchNotes: true },
          },
        },
      }),
      prisma.technology.findMany({
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { competitors: true },
          },
        },
      }),
      prisma.trendTag.findMany({
        orderBy: { name: 'asc' },
        include: {
          _count: {
            select: { researchNotes: true },
          },
        },
      }),
    ]);

    res.json({ industries, serviceCategories, technologies, trendTags });
  } catch (err) {
    next(err);
  }
});

// --- Industries ---
router.get('/industries', async (_req, res, next) => {
  try {
    const data = await prisma.industry.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { competitors: true, researchNotes: true, opportunities: true } } },
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/industries/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const industry = await prisma.industry.findUnique({
      where: { id },
      include: {
        competitors: { orderBy: { name: 'asc' } },
        researchNotes: { orderBy: { researchDate: 'desc' } },
        opportunities: { orderBy: { createdAt: 'desc' } },
        _count: { select: { competitors: true, researchNotes: true, opportunities: true } },
      },
    });
    if (!industry) throw new AppError('Industry not found', 404, 'NOT_FOUND');
    res.json(industry);
  } catch (err) {
    next(err);
  }
});

router.post('/industries', async (req, res, next) => {
  try {
    const payload = namedTaxonomySchema.parse(req.body);
    const created = await prisma.industry.create({
      data: {
        name: payload.name,
        description: payload.description ?? null,
        isSampleData: false,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/industries/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const payload = namedTaxonomySchema.partial().parse(req.body);
    const updated = await prisma.industry.update({
      where: { id },
      data: payload,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/industries/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    await prisma.industry.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// --- Service Categories ---
router.get('/services', async (_req, res, next) => {
  try {
    const data = await prisma.serviceCategory.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { competitors: true, researchNotes: true } } },
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/services/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const service = await prisma.serviceCategory.findUnique({
      where: { id },
      include: {
        competitors: { include: { competitor: { include: { industry: true } } } },
        researchNotes: { orderBy: { researchDate: 'desc' } },
        _count: { select: { competitors: true, researchNotes: true } },
      },
    });
    if (!service) throw new AppError('Service category not found', 404, 'NOT_FOUND');
    res.json(service);
  } catch (err) {
    next(err);
  }
});

router.post('/services', async (req, res, next) => {
  try {
    const payload = namedTaxonomySchema.parse(req.body);
    const created = await prisma.serviceCategory.create({
      data: {
        name: payload.name,
        description: payload.description ?? null,
        isSampleData: false,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/services/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const payload = namedTaxonomySchema.partial().parse(req.body);
    const updated = await prisma.serviceCategory.update({ where: { id }, data: payload });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/services/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    await prisma.serviceCategory.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// --- Technologies ---
router.get('/technologies', async (_req, res, next) => {
  try {
    const data = await prisma.technology.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { competitors: true } } },
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/technologies/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const tech = await prisma.technology.findUnique({
      where: { id },
      include: {
        competitors: { include: { competitor: { include: { industry: true } } } },
        _count: { select: { competitors: true } },
      },
    });
    if (!tech) throw new AppError('Technology not found', 404, 'NOT_FOUND');
    res.json(tech);
  } catch (err) {
    next(err);
  }
});

router.post('/technologies', async (req, res, next) => {
  try {
    const payload = technologySchema.parse(req.body);
    const created = await prisma.technology.create({
      data: {
        name: payload.name,
        category: payload.category ?? null,
        isSampleData: false,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/technologies/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const payload = technologySchema.partial().parse(req.body);
    const updated = await prisma.technology.update({ where: { id }, data: payload });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/technologies/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    await prisma.technology.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// --- Trend Tags ---
router.get('/trends', async (_req, res, next) => {
  try {
    const data = await prisma.trendTag.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { researchNotes: true } } },
    });
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/trends/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const trend = await prisma.trendTag.findUnique({
      where: { id },
      include: {
        researchNotes: {
          orderBy: { researchDate: 'desc' },
          include: { competitor: true, industry: true, serviceCategory: true },
        },
        _count: { select: { researchNotes: true } },
      },
    });
    if (!trend) throw new AppError('Trend tag not found', 404, 'NOT_FOUND');
    res.json(trend);
  } catch (err) {
    next(err);
  }
});

router.post('/trends', async (req, res, next) => {
  try {
    const payload = namedTaxonomySchema.parse(req.body);
    const created = await prisma.trendTag.create({
      data: {
        name: payload.name,
        description: payload.description ?? null,
        isSampleData: false,
      },
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/trends/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const payload = namedTaxonomySchema.partial().parse(req.body);
    const updated = await prisma.trendTag.update({ where: { id }, data: payload });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/trends/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    await prisma.trendTag.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
