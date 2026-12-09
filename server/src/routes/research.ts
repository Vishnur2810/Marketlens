import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const httpUrlSchema = z
  .string()
  .trim()
  .url('Source URL must be a valid URL')
  .refine((val) => {
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Source URL must start with http:// or https://');

const researchNoteBodySchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  findings: z.string().trim().min(10, 'Findings must be at least 10 characters').max(5000),
  observations: z.string().trim().min(5, 'Observations must be at least 5 characters').max(5000),
  sourceUrl: httpUrlSchema,
  researchDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid research date'),
  competitorId: z.string().uuid().optional().nullable(),
  industryId: z.string().uuid().optional().nullable(),
  serviceCategoryId: z.string().uuid().optional().nullable(),
  trendTagId: z.string().uuid().optional().nullable(),
});

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  competitorId: z.string().uuid().optional(),
  industryId: z.string().uuid().optional(),
  serviceCategoryId: z.string().uuid().optional(),
  trendTagId: z.string().uuid().optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  isSampleData: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const uuidParam = z.string().uuid('Invalid research note ID');

const noteInclude = {
  competitor: { select: { id: true, name: true, websiteUrl: true, isSampleData: true } },
  industry: { select: { id: true, name: true } },
  serviceCategory: { select: { id: true, name: true } },
  trendTag: { select: { id: true, name: true } },
  _count: { select: { opportunities: true } },
};

router.get('/', async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const where: Prisma.ResearchNoteWhereInput = {};

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { findings: { contains: query.search, mode: 'insensitive' } },
        { observations: { contains: query.search, mode: 'insensitive' } },
        { sourceUrl: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.competitorId) where.competitorId = query.competitorId;
    if (query.industryId) where.industryId = query.industryId;
    if (query.serviceCategoryId) where.serviceCategoryId = query.serviceCategoryId;
    if (query.trendTagId) where.trendTagId = query.trendTagId;
    if (query.isSampleData !== undefined) where.isSampleData = query.isSampleData === 'true';

    if (query.fromDate || query.toDate) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (query.fromDate) {
        const d = new Date(query.fromDate);
        if (!Number.isNaN(d.getTime())) dateFilter.gte = d;
      }
      if (query.toDate) {
        const d = new Date(query.toDate);
        if (!Number.isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          dateFilter.lte = d;
        }
      }
      where.researchDate = dateFilter;
    }

    const skip = (query.page - 1) * query.limit;

    const [total, data] = await Promise.all([
      prisma.researchNote.count({ where }),
      prisma.researchNote.findMany({
        where,
        include: noteInclude,
        orderBy: [{ researchDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
    ]);

    res.json({
      data,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const note = await prisma.researchNote.findUnique({
      where: { id },
      include: {
        ...noteInclude,
        opportunities: {
          include: {
            opportunity: {
              select: { id: true, title: true, priority: true, status: true, isSampleData: true },
            },
          },
        },
      },
    });
    if (!note) throw new AppError('Research note not found', 404, 'NOT_FOUND');
    res.json(note);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = researchNoteBodySchema.parse(req.body);
    const created = await prisma.researchNote.create({
      data: {
        title: body.title,
        findings: body.findings,
        observations: body.observations,
        sourceUrl: body.sourceUrl,
        researchDate: new Date(body.researchDate),
        competitorId: body.competitorId || null,
        industryId: body.industryId || null,
        serviceCategoryId: body.serviceCategoryId || null,
        trendTagId: body.trendTagId || null,
        isSampleData: false,
      },
      include: noteInclude,
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const body = researchNoteBodySchema.parse(req.body);

    const updated = await prisma.researchNote.update({
      where: { id },
      data: {
        title: body.title,
        findings: body.findings,
        observations: body.observations,
        sourceUrl: body.sourceUrl,
        researchDate: new Date(body.researchDate),
        competitorId: body.competitorId || null,
        industryId: body.industryId || null,
        serviceCategoryId: body.serviceCategoryId || null,
        trendTagId: body.trendTagId || null,
      },
      include: noteInclude,
    });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    await prisma.researchNote.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
