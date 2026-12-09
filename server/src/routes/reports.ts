import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { buildComparisonPayload } from './compare';
import {
  generateReportCsv,
  generateReportPdfBuffer,
  ReportBundle,
} from '../services/reportGenerator';

const router = Router();

const reportSelectionSchema = z.object({
  title: z.string().trim().min(1).max(160).default('Custom Intelligence Brief'),
  competitorIds: z.array(z.string().uuid()).default([]),
  researchNoteIds: z.array(z.string().uuid()).default([]),
  opportunityIds: z.array(z.string().uuid()).default([]),
  includeComparison: z.boolean().default(true),
});

async function assembleReportBundle(input: z.infer<typeof reportSelectionSchema>): Promise<ReportBundle> {
  const totalSelected =
    input.competitorIds.length + input.researchNoteIds.length + input.opportunityIds.length;

  if (totalSelected === 0) {
    throw new AppError(
      'Select at least one competitor, research note, or opportunity to generate a report.',
      400,
      'EMPTY_REPORT_SELECTION'
    );
  }

  const [competitors, researchNotes, opportunities] = await Promise.all([
    input.competitorIds.length > 0
      ? prisma.competitor.findMany({
          where: { id: { in: input.competitorIds } },
          orderBy: { name: 'asc' },
          include: {
            industry: true,
            services: { include: { serviceCategory: true } },
            technologies: { include: { technology: true } },
            _count: { select: { researchNotes: true } },
          },
        })
      : Promise.resolve([]),
    input.researchNoteIds.length > 0
      ? prisma.researchNote.findMany({
          where: { id: { in: input.researchNoteIds } },
          orderBy: { researchDate: 'desc' },
          include: {
            competitor: { select: { id: true, name: true } },
            industry: { select: { id: true, name: true } },
            serviceCategory: { select: { id: true, name: true } },
            trendTag: { select: { id: true, name: true } },
          },
        })
      : Promise.resolve([]),
    input.opportunityIds.length > 0
      ? prisma.opportunity.findMany({
          where: { id: { in: input.opportunityIds } },
          orderBy: { createdAt: 'desc' },
          include: {
            industry: { select: { id: true, name: true } },
            supportingNotes: {
              include: {
                researchNote: { select: { id: true, title: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  let comparisonSummary: ReportBundle['comparisonSummary'] = null;
  if (input.includeComparison && competitors.length >= 2 && competitors.length <= 5) {
    const comp = await buildComparisonPayload(competitors.map((c) => c.id));
    comparisonSummary = {
      commonServices: comp.summary.commonServices,
      commonTechnologies: comp.summary.commonTechnologies,
      unofferedCatalogServices: comp.summary.unofferedCatalogServices,
    };
  }

  const containsSampleData =
    competitors.some((c) => c.isSampleData) ||
    researchNotes.some((n) => n.isSampleData) ||
    opportunities.some((o) => o.isSampleData);

  return {
    title: input.title,
    generatedAt: new Date().toISOString(),
    competitors,
    researchNotes,
    opportunities,
    comparisonSummary,
    containsSampleData,
  };
}

router.post('/preview', async (req, res, next) => {
  try {
    const payload = reportSelectionSchema.parse(req.body);
    const bundle = await assembleReportBundle(payload);
    res.json(bundle);
  } catch (err) {
    next(err);
  }
});

router.post('/export/csv', async (req, res, next) => {
  try {
    const payload = reportSelectionSchema.parse(req.body);
    const bundle = await assembleReportBundle(payload);
    const csv = generateReportCsv(bundle);
    const dateStamp = bundle.generatedAt.slice(0, 10);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="marketlens-report-${dateStamp}.csv"`);
    res.send(csv);
  } catch (err) {
    next(err);
  }
});

router.post('/export/pdf', async (req, res, next) => {
  try {
    const payload = reportSelectionSchema.parse(req.body);
    const bundle = await assembleReportBundle(payload);
    const pdfBuffer = await generateReportPdfBuffer(bundle);
    const dateStamp = bundle.generatedAt.slice(0, 10);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="marketlens-report-${dateStamp}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

export default router;
