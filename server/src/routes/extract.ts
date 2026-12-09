import { Router } from 'express';
import { z } from 'zod';
import { extractWebsiteMetadata } from '../services/metadataExtractor';
import { createRateLimiter } from '../middleware/rateLimit';

const router = Router();
const extractLimiter = createRateLimiter(20, 60_000);

const extractSchema = z.object({
  url: z.string().trim().min(1, 'URL is required').max(2048, 'URL is too long'),
});

router.post('/', extractLimiter, async (req, res, next) => {
  try {
    const { url } = extractSchema.parse(req.body);
    const result = await extractWebsiteMetadata(url);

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

export default router;
