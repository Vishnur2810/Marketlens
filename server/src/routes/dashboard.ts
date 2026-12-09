import { Router } from 'express';
import { prisma } from '../lib/prisma';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const [
      totalCompetitors,
      sampleCompetitorsCount,
      totalResearchNotes,
      totalOpportunities,
      totalIndustries,
      competitorsByIndustry,
      servicesGrouped,
      technologiesGrouped,
      opportunitiesByStatus,
      opportunitiesByPriority,
      industries,
      serviceCategories,
      technologies,
      recentResearch,
      recentOpportunities,
      trackedCompetitors,
    ] = await Promise.all([
      prisma.competitor.count(),
      prisma.competitor.count({ where: { isSampleData: true } }),
      prisma.researchNote.count(),
      prisma.opportunity.count(),
      prisma.industry.count(),
      prisma.competitor.groupBy({
        by: ['industryId'],
        _count: { id: true },
      }),
      prisma.competitorService.groupBy({
        by: ['serviceCategoryId'],
        _count: { competitorId: true },
        orderBy: { _count: { competitorId: 'desc' } },
      }),
      prisma.competitorTechnology.groupBy({
        by: ['technologyId'],
        _count: { competitorId: true },
        orderBy: { _count: { competitorId: 'desc' } },
      }),
      prisma.opportunity.groupBy({
        by: ['status'],
        _count: { id: true },
      }),
      prisma.opportunity.groupBy({
        by: ['priority'],
        _count: { id: true },
      }),
      prisma.industry.findMany({ select: { id: true, name: true } }),
      prisma.serviceCategory.findMany({ select: { id: true, name: true } }),
      prisma.technology.findMany({ select: { id: true, name: true, category: true } }),
      prisma.researchNote.findMany({
        take: 5,
        orderBy: [{ researchDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          competitor: { select: { id: true, name: true, websiteUrl: true } },
          industry: { select: { id: true, name: true } },
          trendTag: { select: { id: true, name: true } },
        },
      }),
      prisma.opportunity.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          industry: { select: { id: true, name: true } },
          _count: { select: { supportingNotes: true } },
        },
      }),
      prisma.competitor.findMany({
        take: 8,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          name: true,
          websiteUrl: true,
          isSampleData: true,
          industry: { select: { name: true } },
        },
      }),
    ]);

    const industryNameMap = new Map(industries.map((i) => [i.id, i.name]));
    const serviceNameMap = new Map(serviceCategories.map((s) => [s.id, s.name]));
    const techMap = new Map(technologies.map((t) => [t.id, t]));

    const industryDistribution = competitorsByIndustry
      .map((row) => ({
        industryId: row.industryId,
        name: industryNameMap.get(row.industryId) ?? 'Unknown',
        count: row._count.id,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const topServices = servicesGrouped.map((row) => ({
      serviceCategoryId: row.serviceCategoryId,
      name: serviceNameMap.get(row.serviceCategoryId) ?? 'Unknown',
      count: row._count.competitorId,
    }));

    const topTechnologies = technologiesGrouped.slice(0, 10).map((row) => {
      const t = techMap.get(row.technologyId);
      return {
        technologyId: row.technologyId,
        name: t?.name ?? 'Unknown',
        category: t?.category ?? null,
        count: row._count.competitorId,
      };
    });

    res.json({
      generatedAt: new Date().toISOString(),
      kpis: {
        totalCompetitors,
        sampleCompetitorsCount,
        realCompetitorsCount: totalCompetitors - sampleCompetitorsCount,
        totalResearchNotes,
        totalOpportunities,
        totalIndustries,
      },
      industryDistribution,
      topServices,
      topTechnologies,
      opportunitiesByStatus: opportunitiesByStatus.map((r) => ({
        status: r.status,
        count: r._count.id,
      })),
      opportunitiesByPriority: opportunitiesByPriority.map((r) => ({
        priority: r.priority,
        count: r._count.id,
      })),
      recentResearch,
      recentOpportunities,
      trackedCompetitors,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
