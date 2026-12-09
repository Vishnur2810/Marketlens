import { Router } from 'express';
import { OpportunityPriority, OpportunityStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const opportunityBodySchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  marketGap: z.string().trim().min(10, 'Market gap description must be at least 10 characters').max(4000),
  proposedService: z.string().trim().min(10, 'Proposed service must be at least 10 characters').max(4000),
  priority: z.nativeEnum(OpportunityPriority).default(OpportunityPriority.MEDIUM),
  status: z.nativeEnum(OpportunityStatus).default(OpportunityStatus.IDENTIFIED),
  industryId: z.string().uuid().optional().nullable(),
  supportingNoteIds: z
    .array(z.string().uuid())
    .min(1, 'At least one supporting research note is required'),
});

const listQuerySchema = z.object({
  search: z.string().trim().optional(),
  industryId: z.string().uuid().optional(),
  priority: z.nativeEnum(OpportunityPriority).optional(),
  status: z.nativeEnum(OpportunityStatus).optional(),
  isSampleData: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const uuidParam = z.string().uuid('Invalid opportunity ID');

const opportunityInclude = {
  industry: true,
  supportingNotes: {
    include: {
      researchNote: {
        select: {
          id: true,
          title: true,
          researchDate: true,
          sourceUrl: true,
          isSampleData: true,
          competitor: { select: { id: true, name: true } },
        },
      },
    },
  },
};

router.get('/', async (req, res, next) => {
  try {
    const query = listQuerySchema.parse(req.query);
    const where: Prisma.OpportunityWhereInput = {};

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { marketGap: { contains: query.search, mode: 'insensitive' } },
        { proposedService: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.industryId) where.industryId = query.industryId;
    if (query.priority) where.priority = query.priority;
    if (query.status) where.status = query.status;
    if (query.isSampleData !== undefined) where.isSampleData = query.isSampleData === 'true';

    const skip = (query.page - 1) * query.limit;

    const [total, data] = await Promise.all([
      prisma.opportunity.count({ where }),
      prisma.opportunity.findMany({
        where,
        include: opportunityInclude,
        orderBy: [{ createdAt: 'desc' }],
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
    const opp = await prisma.opportunity.findUnique({
      where: { id },
      include: opportunityInclude,
    });
    if (!opp) throw new AppError('Opportunity not found', 404, 'NOT_FOUND');
    res.json(opp);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const body = opportunityBodySchema.parse(req.body);
    const uniqueNoteIds = Array.from(new Set(body.supportingNoteIds));

    const existingNotes = await prisma.researchNote.count({
      where: { id: { in: uniqueNoteIds } },
    });
    if (existingNotes !== uniqueNoteIds.length) {
      throw new AppError('One or more supporting research notes do not exist.', 400, 'INVALID_REFERENCE');
    }

    const created = await prisma.opportunity.create({
      data: {
        title: body.title,
        marketGap: body.marketGap,
        proposedService: body.proposedService,
        priority: body.priority,
        status: body.status,
        industryId: body.industryId || null,
        isSampleData: false,
        supportingNotes: {
          create: uniqueNoteIds.map((researchNoteId) => ({ researchNoteId })),
        },
      },
      include: opportunityInclude,
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = uuidParam.parse(req.params.id);
    const body = opportunityBodySchema.parse(req.body);
    const uniqueNoteIds = Array.from(new Set(body.supportingNoteIds));

    const existing = await prisma.opportunity.findUnique({ where: { id } });
    if (!existing) throw new AppError('Opportunity not found', 404, 'NOT_FOUND');

    const existingNotes = await prisma.researchNote.count({
      where: { id: { in: uniqueNoteIds } },
    });
    if (existingNotes !== uniqueNoteIds.length) {
      throw new AppError('One or more supporting research notes do not exist.', 400, 'INVALID_REFERENCE');
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.opportunityResearchNote.deleteMany({ where: { opportunityId: id } });
      return tx.opportunity.update({
        where: { id },
        data: {
          title: body.title,
          marketGap: body.marketGap,
          proposedService: body.proposedService,
          priority: body.priority,
          status: body.status,
          industryId: body.industryId || null,
          supportingNotes: {
            create: uniqueNoteIds.map((researchNoteId) => ({ researchNoteId })),
          },
        },
        include: opportunityInclude,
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
    await prisma.opportunity.delete({ where: { id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
