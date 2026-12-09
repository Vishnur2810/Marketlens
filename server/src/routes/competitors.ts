import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const httpUrlSchema = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .refine((val) => {
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://');

const serviceAssignmentSchema = z.object({
  serviceCategoryId: z.string().uuid(),
  tier: z.string().trim().max(60).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

const competitorBodySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(150),
  websiteUrl: httpUrlSchema,
  industryId: z.string().uuid('Valid industry is required'),
  location: z.string().trim().min(2, 'Location is required').max(150),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
  pageTitle: z.string().trim().max(500).optional().nullable(),
  metaDescription: z.string().trim().max(1000).optional().nullable(),
  lastExtractedAt: z.string().datetime().optional().nullable(),
  serviceIds: z.array(z.string().uuid()).optional(),
  services: z.array(serviceAssignmentSchema).optional(),
  technologyIds: z.array(z.string().uuid()).optional(),
});

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  industryId: z.string().uuid().optional(),
  serviceCategoryId: z.string().uuid().optional(),
  technologyId: z.string().uuid().optional(),
  isSampleData: z.enum(['true', 'false']).optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

const uuidParam = z.string().uuid('Invalid competitor ID');

function normalizeHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return rawUrl.toLowerCase();
  }
}

const competitorInclude = {
  industry: true,
  services: {
    include: { serviceCategory: true },
    orderBy: { serviceCategory: { name: 'asc' as const } },
  },
  technologies: {
    include: { technology: true },
    orderBy: { technology: { name: 'asc' as const } },
  },
  _count: {
    select: { researchNotes: true },
  },
};

router.get('/', async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const where: Prisma.CompetitorWhereInput = {};

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
        { websiteUrl: { contains: query.search, mode: 'insensitive' } },
        { pageTitle: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.industryId) where.industryId = query.industryId;
    if (query.isSampleData !== undefined) where.isSampleData = query.isSampleData === 'true';

    if (query.serviceCategoryId) {
      where.services = { some: { serviceCategoryId: query.serviceCategoryId } };
    }

    if (query.technologyId) {
      where.technologies = { some: { technologyId: query.technologyId } };
    }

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
      where.createdAt = dateFilter;
    }

    const skip = (query.page - 1) * query.limit;

    const [total, data] = await Promise.all([
      prisma.competitor.count({ where }),
      prisma.competitor.findMany({
        where,
        include: competitorInclude,
        orderBy: { [query.sortBy]: query.sortOrder },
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
    const competitor = await prisma.competitor.findUnique({
      where: { id },
      include: {
        ...competitorInclude,
        researchNotes: {
          orderBy: { researchDate: 'desc' },
          include: {
            industry: true,
            serviceCategory: true,
            trendTag: true,
          },
        },
      },
    });
    if (!competitor) throw new AppError('Competitor not found', 404, 'NOT_FOUND');
    res.json(competitor);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = competitorBodySchema.parse(req.body);

    // Check for duplicate domain (non-blocking warning)
    const incomingHost = normalizeHostname(body.websiteUrl);
    const existingAll = await prisma.competitor.findMany({
      select: { id: true, name: true, websiteUrl: true },
    });
    const duplicate = existingAll.find((c) => normalizeHostname(c.websiteUrl) === incomingHost);

    const serviceEntries =
      body.services ??
      (body.serviceIds ?? []).map((serviceCategoryId) => ({
        serviceCategoryId,
        tier: null,
        notes: null,
      }));

    const uniqueServices = Array.from(
      new Map(serviceEntries.map((s) => [s.serviceCategoryId, s])).values()
    );
    const uniqueTechIds = Array.from(new Set(body.technologyIds ?? []));

    const created = await prisma.competitor.create({
      data: {
        name: body.name,
        websiteUrl: body.websiteUrl,
        industryId: body.industryId,
        location: body.location,
        description: body.description,
        pageTitle: body.pageTitle ?? null,
        metaDescription: body.metaDescription ?? null,
        lastExtractedAt: body.lastExtractedAt ? new Date(body.lastExtractedAt) : null,
        isSampleData: false,
        services: {
          create: uniqueServices.map((s) => ({
            serviceCategoryId: s.serviceCategoryId,
            tier: s.tier ?? null,
            notes: s.notes ?? null,
          })),
        },
        technologies: {
          create: uniqueTechIds.map((technologyId) => ({ technologyId })),
        },
      },
      include: competitorInclude,
    });

    res.status(201).json({
      ...created,
      ...(duplicate
        ? {
            warning: `Another competitor ("${duplicate.name}") already uses the domain "${incomingHost}".`,
          }
        : {}),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const body = competitorBodySchema.parse(req.body);

    const existing = await prisma.competitor.findUnique({ where: { id } });
    if (!existing) throw new AppError('Competitor not found', 404, 'NOT_FOUND');

    const serviceEntries =
      body.services ??
      (body.serviceIds ?? []).map((serviceCategoryId) => ({
        serviceCategoryId,
        tier: null,
        notes: null,
      }));
    const uniqueServices = Array.from(
      new Map(serviceEntries.map((s) => [s.serviceCategoryId, s])).values()
    );
    const uniqueTechIds = Array.from(new Set(body.technologyIds ?? []));

    const updated = await prisma.$transaction(async (tx) => {
      await tx.competitorService.deleteMany({ where: { competitorId: id } });
      await tx.competitorTechnology.deleteMany({ where: { competitorId: id } });

      return tx.competitor.update({
        where: { id },
        data: {
          name: body.name,
          websiteUrl: body.websiteUrl,
          industryId: body.industryId,
          location: body.location,
          description: body.description,
          pageTitle: body.pageTitle ?? null,
          metaDescription: body.metaDescription ?? null,
          lastExtractedAt: body.lastExtractedAt ? new Date(body.lastExtractedAt) : existing.lastExtractedAt,
          services: {
            create: uniqueServices.map((s) => ({
              serviceCategoryId: s.serviceCategoryId,
              tier: s.tier ?? null,
              notes: s.notes ?? null,
            })),
          },
          technologies: {
            create: uniqueTechIds.map((technologyId) => ({ technologyId })),
          },
        },
        include: competitorInclude,
      });
    });

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    await prisma.competitor.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
