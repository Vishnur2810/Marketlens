import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { analyzeRealCompanyWebsite } from '../services/companyAnalyzer';
import { createRateLimiter } from '../middleware/rateLimit';

const router = Router();
const analyzeLimiter = createRateLimiter(20, 60_000);

const analyzeSchema = z.object({
  url: z.string().trim().min(1, 'URL is required').max(2048),
  aiProvider: z.enum(['auto', 'gemini', 'groq', 'openrouter']).optional(),
  aiApiKey: z.string().trim().max(256).optional(),
});

router.get('/ai-status', (_req, res) => {
  const configuredProvider = process.env.GEMINI_API_KEY
    ? 'gemini'
    : process.env.GROQ_API_KEY
      ? 'groq'
      : process.env.OPENROUTER_API_KEY
        ? 'openrouter'
        : null;
  res.json({
    serverKeyConfigured: Boolean(configuredProvider),
    configuredProvider,
    supportedFreeProviders: ['gemini', 'groq', 'openrouter'],
  });
});

router.post('/analyze-website', analyzeLimiter, async (req, res, next) => {
  try {
    const { url, aiProvider, aiApiKey } = analyzeSchema.parse(req.body);
    const result = await analyzeRealCompanyWebsite(url, {}, { provider: aiProvider, apiKey: aiApiKey });

    if (!result.ok) {
      const statusMap: Record<typeof result.code, number> = {
        INVALID_URL: 400,
        UNSUPPORTED_PROTOCOL: 400,
        SSRF_BLOCKED: 403,
        DNS_ERROR: 422,
        TIMEOUT: 504,
        RESPONSE_TOO_LARGE: 413,
        TOO_MANY_REDIRECTS: 422,
        HTTP_ERROR: 422,
        UNSUPPORTED_CONTENT_TYPE: 415,
        NETWORK_ERROR: 502,
      };
      res.status(statusMap[result.code] || 422).json({
        error: result.message,
        code: result.code,
        ...(result.upstreamStatus ? { upstreamStatus: result.upstreamStatus } : {}),
      });
      return;
    }

    res.json(result.data);
  } catch (err) {
    next(err);
  }
});

// Clear all seeded sample competitors, research notes, and opportunities (keeping taxonomies intact)
router.delete('/sample-data', async (_req, res, next) => {
  try {
    const result = await prisma.$transaction(async (tx) => {
      await tx.opportunityResearchNote.deleteMany({
        where: { opportunity: { isSampleData: true } },
      });
      const deletedOpportunities = await tx.opportunity.deleteMany({
        where: { isSampleData: true },
      });
      const deletedNotes = await tx.researchNote.deleteMany({
        where: { isSampleData: true },
      });
      const deletedCompetitors = await tx.competitor.deleteMany({
        where: { isSampleData: true },
      });
      return {
        deletedCompetitors: deletedCompetitors.count,
        deletedNotes: deletedNotes.count,
        deletedOpportunities: deletedOpportunities.count,
      };
    });

    res.json({
      message: 'Cleared labeled sample competitors, research notes, and opportunities.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
