import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';

const router = Router();

const uuidSchema = z.string().uuid();

export async function buildComparisonPayload(ids: string[]) {
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length < 2 || uniqueIds.length > 5) {
    throw new AppError('Select between 2 and 5 distinct competitors to compare.', 400, 'INVALID_COMPARISON_COUNT');
  }

  const competitors = await prisma.competitor.findMany({
    where: { id: { in: uniqueIds } },
    include: {
      industry: true,
      services: { include: { serviceCategory: true } },
      technologies: { include: { technology: true } },
      _count: { select: { researchNotes: true } },
    },
  });

  if (competitors.length < 2) {
    throw new AppError('At least 2 valid competitors are required for comparison.', 404, 'NOT_FOUND');
  }

  // Preserve requested ordering
  const orderMap = new Map(uniqueIds.map((id, index) => [id, index]));
  competitors.sort((a, b) => (orderMap.get(a.id) ?? 0) - (orderMap.get(b.id) ?? 0));

  const totalSelected = competitors.length;

  // Build service matrix
  const serviceMap = new Map<
    string,
    { id: string; name: string; competitorIds: string[]; count: number; sharedByAll: boolean }
  >();
  for (const comp of competitors) {
    for (const cs of comp.services) {
      const existing = serviceMap.get(cs.serviceCategoryId);
      if (existing) {
        existing.competitorIds.push(comp.id);
        existing.count += 1;
      } else {
        serviceMap.set(cs.serviceCategoryId, {
          id: cs.serviceCategoryId,
          name: cs.serviceCategory.name,
          competitorIds: [comp.id],
          count: 1,
          sharedByAll: false,
        });
      }
    }
  }

  const allServices = Array.from(serviceMap.values())
    .map((s) => ({ ...s, sharedByAll: s.count === totalSelected }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Build technology matrix
  const techMap = new Map<
    string,
    { id: string; name: string; category: string | null; competitorIds: string[]; count: number; sharedByAll: boolean }
  >();
  for (const comp of competitors) {
    for (const ct of comp.technologies) {
      const existing = techMap.get(ct.technologyId);
      if (existing) {
        existing.competitorIds.push(comp.id);
        existing.count += 1;
      } else {
        techMap.set(ct.technologyId, {
          id: ct.technologyId,
          name: ct.technology.name,
          category: ct.technology.category,
          competitorIds: [comp.id],
          count: 1,
          sharedByAll: false,
        });
      }
    }
  }

  const allTechnologies = Array.from(techMap.values())
    .map((t) => ({ ...t, sharedByAll: t.count === totalSelected }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Identify service gaps from the full catalog of tracked ServiceCategories
  const allCatalogServices = await prisma.serviceCategory.findMany({
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  const unofferedServices = allCatalogServices
    .filter((s) => !serviceMap.has(s.id))
    .map((s) => s.name);

  const uniqueServicesByCompetitor = competitors.map((c) => ({
    competitorId: c.id,
    competitorName: c.name,
    services: allServices
      .filter((s) => s.count === 1 && s.competitorIds[0] === c.id)
      .map((s) => s.name),
  }));

  const uniqueTechnologiesByCompetitor = competitors.map((c) => ({
    competitorId: c.id,
    competitorName: c.name,
    technologies: allTechnologies
      .filter((t) => t.count === 1 && t.competitorIds[0] === c.id)
      .map((t) => t.name),
  }));

  return {
    competitors,
    allServices,
    allTechnologies,
    summary: {
      commonServices: allServices.filter((s) => s.sharedByAll).map((s) => s.name),
      partialServices: allServices
        .filter((s) => s.count > 1 && !s.sharedByAll)
        .map((s) => ({ name: s.name, count: s.count, outOf: totalSelected })),
      uniqueServicesByCompetitor,
      unofferedCatalogServices: unofferedServices,
      commonTechnologies: allTechnologies.filter((t) => t.sharedByAll).map((t) => t.name),
      uniqueTechnologiesByCompetitor,
      totalResearchNotes: competitors.reduce((sum, c) => sum + c._count.researchNotes, 0),
    },
  };
}

router.get('/', async (req, res, next) => {
  try {
    const rawIds = typeof req.query.ids === 'string' ? req.query.ids : '';
    const parsedIds = rawIds
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean);

    for (const id of parsedIds) {
      uuidSchema.parse(id);
    }

    const payload = await buildComparisonPayload(parsedIds);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

export default router;
