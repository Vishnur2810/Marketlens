import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';

export interface ExtractedMetadata {
  url: string;
  finalUrl: string;
  statusCode: number;
  pageTitle: string | null;
  metaDescription: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  canonicalUrl: string | null;
  extractedAt: string;
}

export interface ExtractionErrorResult {
  ok: false;
  code:
    | 'INVALID_URL'
    | 'UNSUPPORTED_PROTOCOL'
    | 'SSRF_BLOCKED'
    | 'DNS_ERROR'
    | 'TIMEOUT'
    | 'RESPONSE_TOO_LARGE'
    | 'TOO_MANY_REDIRECTS'
    | 'HTTP_ERROR'
    | 'UNSUPPORTED_CONTENT_TYPE'
    | 'NETWORK_ERROR';
  message: string;
  upstreamStatus?: number;
}

export type ExtractionResult = ({ ok: true; data: ExtractedMetadata }) | ExtractionErrorResult;

export type HtmlFetchResult =
  | {
      ok: true;
      url: string;
      finalUrl: string;
      statusCode: number;
      html: string;
    }
  | ExtractionErrorResult;

export interface ExtractOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  userAgent?: string;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
  fetchFn?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_MAX_REDIRECTS = 5;
const DEFAULT_USER_AGENT =
  'MarketLensBot/1.0 (+https://basixeratech.com; Ethical Public Metadata Reader)';

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = (value << 8) | num;
  }
  return value >>> 0;
}

function inIpv4Cidr(ipInt: number, baseIp: string, prefixLen: number): boolean {
  const baseInt = ipv4ToInt(baseIp);
  if (baseInt === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isBlockedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const version = net.isIP(ip);
  if (version === 0) return true;

  if (version === 4) {
    const ipInt = ipv4ToInt(ip);
    if (ipInt === null) return true;
    const blockedCidrs: Array<[string, number]> = [
      ['0.0.0.0', 8],
      ['10.0.0.0', 8],
      ['100.64.0.0', 10],
      ['127.0.0.0', 8],
      ['169.254.0.0', 16],
      ['172.16.0.0', 12],
      ['192.0.0.0', 24],
      ['192.0.2.0', 24],
      ['192.168.0.0', 16],
      ['198.18.0.0', 15],
      ['198.51.100.0', 24],
      ['203.0.113.0', 24],
      ['224.0.0.0', 4],
      ['240.0.0.0', 4],
    ];
    return blockedCidrs.some(([base, prefix]) => inIpv4Cidr(ipInt, base, prefix));
  }

  if (ip === '::' || ip === '::1') return true;

  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (net.isIP(mapped) === 4) {
      return isBlockedIp(mapped);
    }
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isBlockedIp(v4);
    }
  }

  const firstHextet = parseInt(ip.split(':')[0] || '0', 16);
  if ((firstHextet & 0xfe00) === 0xfc00) return true;
  if ((firstHextet & 0xffc0) === 0xfe80) return true;
  if ((firstHextet & 0xff00) === 0xff00) return true;

  return false;
}

function validateAndNormalizeUrl(rawUrl: string): { ok: true; url: URL } | ExtractionErrorResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, code: 'INVALID_URL', message: 'Please provide a website URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      code: 'INVALID_URL',
      message: 'Invalid URL format. Include http:// or https:// (for example, https://example.com).',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      ok: false,
      code: 'UNSUPPORTED_PROTOCOL',
      message: `Unsupported URL protocol "${parsed.protocol}". Only public http:// and https:// URLs are allowed.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      code: 'INVALID_URL',
      message: 'URLs containing embedded credentials are not permitted.',
    };
  }

  const hostLower = parsed.hostname.toLowerCase();
  if (
    hostLower === 'localhost' ||
    hostLower.endsWith('.localhost') ||
    hostLower.endsWith('.local') ||
    hostLower.endsWith('.internal')
  ) {
    return {
      ok: false,
      code: 'SSRF_BLOCKED',
      message: 'Local or internal hostnames are blocked for security reasons.',
    };
  }

  return { ok: true, url: parsed };
}

async function assertPublicHostname(
  hostname: string,
  lookupFn: (h: string) => Promise<Array<{ address: string; family: number }>>
): Promise<{ ok: true } | ExtractionErrorResult> {
  const cleanHost = hostname.replace(/^\[|\]$/g, '');

  if (net.isIP(cleanHost) !== 0) {
    if (isBlockedIp(cleanHost)) {
      return {
        ok: false,
        code: 'SSRF_BLOCKED',
        message: 'Access to private, loopback, or link-local IP addresses is blocked.',
      };
    }
    return { ok: true };
  }

  try {
    const records = await lookupFn(cleanHost);
    if (!records || records.length === 0) {
      return {
        ok: false,
        code: 'DNS_ERROR',
        message: `Could not resolve domain "${cleanHost}". Please verify the URL.`,
      };
    }

    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return {
          ok: false,
          code: 'SSRF_BLOCKED',
          message: `Domain "${cleanHost}" resolved to a private or restricted IP address and was blocked.`,
        };
      }
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      code: 'DNS_ERROR',
      message: `DNS lookup failed for "${cleanHost}". The website may not exist or is unreachable.`,
    };
  }
}

async function readBodyWithLimit(
  response: Response,
  maxBytes: number
): Promise<{ ok: true; text: string } | ExtractionErrorResult> {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return {
        ok: false,
        code: 'RESPONSE_TOO_LARGE',
        message: `Page exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB safety limit.`,
      };
    }
  }

  if (!response.body) {
    return { ok: true, text: '' };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          return {
            ok: false,
            code: 'RESPONSE_TOO_LARGE',
            message: `Page exceeded the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB safety limit while downloading.`,
          };
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const buffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return { ok: true, text: buffer.toString('utf-8') };
}

function cleanText(value: string | undefined | null): string | null {
  if (!value) return null;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length > 0 ? normalized.slice(0, 1000) : null;
}

export function parseHtmlMetadata(
  html: string,
  finalUrl: string
): Omit<ExtractedMetadata, 'url' | 'finalUrl' | 'statusCode' | 'extractedAt'> {
  const $ = cheerio.load(html);

  const rawTitle = cleanText($('head > title').first().text() || $('title').first().text());
  const ogTitle = cleanText($('meta[property="og:title"]').attr('content'));
  const twitterTitle = cleanText($('meta[name="twitter:title"]').attr('content'));

  const rawDesc = cleanText(
    $('meta[name="description"]').attr('content') ||
      $('meta[name="Description"]').attr('content')
  );
  const ogDescription = cleanText($('meta[property="og:description"]').attr('content'));
  const twitterDesc = cleanText($('meta[name="twitter:description"]').attr('content'));

  const rawCanonical = cleanText($('link[rel="canonical"]').attr('href'));
  let canonicalUrl: string | null = null;
  if (rawCanonical) {
    try {
      canonicalUrl = new URL(rawCanonical, finalUrl).toString();
    } catch {
      canonicalUrl = null;
    }
  }

  return {
    pageTitle: rawTitle || ogTitle || twitterTitle || null,
    metaDescription: rawDesc || ogDescription || twitterDesc || null,
    ogTitle,
    ogDescription,
    canonicalUrl,
  };
}

export async function fetchPublicHtml(
  rawUrl: string,
  options: ExtractOptions = {}
): Promise<HtmlFetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  const lookupFn = options.lookupFn ?? ((host: string) => dns.lookup(host, { all: true }));
  const fetchFn = options.fetchFn ?? fetch;

  const initialValidation = validateAndNormalizeUrl(rawUrl);
  if (!initialValidation.ok) return initialValidation;

  let currentUrl = initialValidation.url;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount += 1) {
      const dnsCheck = await assertPublicHostname(currentUrl.hostname, lookupFn);
      if (!dnsCheck.ok) return dnsCheck;

      let response: Response;
      try {
        response = await fetchFn(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent': userAgent,
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
            'Accept-Language': 'en-US,en;q=0.8',
          },
        });
      } catch (err: unknown) {
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          return {
            ok: false,
            code: 'TIMEOUT',
            message: `Request timed out after ${Math.round(timeoutMs / 1000)} seconds. You can still save the competitor manually.`,
          };
        }
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          message: 'Unable to connect to the website. It may be offline or blocking automated requests.',
        };
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return {
            ok: false,
            code: 'HTTP_ERROR',
            upstreamStatus: response.status,
            message: `Website returned redirect status ${response.status} without a destination URL.`,
          };
        }

        if (redirectCount === maxRedirects) {
          return {
            ok: false,
            code: 'TOO_MANY_REDIRECTS',
            message: `Website exceeded the maximum of ${maxRedirects} redirects.`,
          };
        }

        let nextUrlStr: string;
        try {
          nextUrlStr = new URL(location, currentUrl).toString();
        } catch {
          return {
            ok: false,
            code: 'INVALID_URL',
            message: 'Website redirected to an invalid URL.',
          };
        }

        const nextValidation = validateAndNormalizeUrl(nextUrlStr);
        if (!nextValidation.ok) return nextValidation;
        currentUrl = nextValidation.url;
        continue;
      }

      if (response.status >= 400) {
        const statusMessages: Record<number, string> = {
          401: 'Website requires authentication (HTTP 401). MarketLens does not bypass logins; enter details manually.',
          403: 'Website blocked automated access or is behind a firewall/paywall (HTTP 403). Enter details manually.',
          404: 'Page not found (HTTP 404). Verify the website URL.',
          429: 'Website rate-limited the request (HTTP 429). Try again later or enter details manually.',
        };
        return {
          ok: false,
          code: 'HTTP_ERROR',
          upstreamStatus: response.status,
          message:
            statusMessages[response.status] ||
            `Website returned HTTP ${response.status}. You can still save the competitor manually.`,
        };
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType && !contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        return {
          ok: false,
          code: 'UNSUPPORTED_CONTENT_TYPE',
          message: `URL returned non-HTML content (${contentType.split(';')[0]}). Only public HTML web pages are supported.`,
        };
      }

      const bodyResult = await readBodyWithLimit(response, maxBytes);
      if (!bodyResult.ok) return bodyResult;

      return {
        ok: true,
        url: initialValidation.url.toString(),
        finalUrl: currentUrl.toString(),
        statusCode: response.status,
        html: bodyResult.text,
      };
    }

    return {
      ok: false,
      code: 'TOO_MANY_REDIRECTS',
      message: `Website exceeded the maximum of ${maxRedirects} redirects.`,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function extractWebsiteMetadata(
  rawUrl: string,
  options: ExtractOptions = {}
): Promise<ExtractionResult> {
  const fetched = await fetchPublicHtml(rawUrl, options);
  if (!fetched.ok) return fetched;

  const parsed = parseHtmlMetadata(fetched.html, fetched.finalUrl);
  return {
    ok: true,
    data: {
      url: fetched.url,
      finalUrl: fetched.finalUrl,
      statusCode: fetched.statusCode,
      ...parsed,
      extractedAt: new Date().toISOString(),
    },
  };
}
