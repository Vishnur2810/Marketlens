import * as cheerio from 'cheerio';
import { prisma } from '../lib/prisma';
import {
  ExtractionErrorResult,
  ExtractOptions,
  fetchPublicHtml,
  parseHtmlMetadata,
} from './metadataExtractor';
import {
  AiCompanyIntelligence,
  AiRequestConfig,
  runRealtimeAiAnalysis,
} from './aiProvider';

export interface DetectedSignal {
  id: string;
  name: string;
  matchedTerms: string[];
  confidence: 'HIGH' | 'MEDIUM';
}

export interface LiveWebsiteAnalysis {
  url: string;
  finalUrl: string;
  statusCode: number;
  analyzedAt: string;
  pageTitle: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  primaryHeadline: string | null;
  keyHeadings: string[];
  suggestedDescription: string | null;
  detectedServices: DetectedSignal[];
  detectedTechnologies: DetectedSignal[];
  aiIntelligence: AiCompanyIntelligence | null;
  basixeraComparison: {
    corePillars: string[];
    overlapScorePercent: number;
    headToHeadServices: string[];
    differentiationGaps: string[];
    adjacentCapabilities: string[];
    summary: string;
    suggestedResearchFindings: string;
    suggestedResearchObservations: string;
  };
}

export type LiveAnalysisResult =
  | { ok: true; data: LiveWebsiteAnalysis }
  | ExtractionErrorResult;

const BASIXERA_CORE_PILLARS = [
  'Website Development',
  'UI/UX Design',
  'Software Development',
  'AI Solutions',
];

const SERVICE_KEYWORDS: Record<string, string[]> = {
  'Website Development': [
    'web development',
    'website development',
    'web app',
    'websites',
    'storefront',
    'ecommerce',
    'e-commerce',
    'cms',
    'webflow',
    'headless commerce',
    'landing page',
  ],
  'UI/UX Design': [
    'ui/ux',
    'ux design',
    'ui design',
    'product design',
    'design system',
    'design systems',
    'user experience',
    'prototyping',
    'figma',
    'ux research',
    'accessibility',
  ],
  'Software Development': [
    'software development',
    'custom software',
    'product engineering',
    'digital product',
    'application development',
    'full-stack',
    'api development',
    'saas',
    'mvp development',
    'platform modernization',
  ],
  'AI Solutions': [
    'ai ',
    'artificial intelligence',
    'generative ai',
    'genai',
    'machine learning',
    'agentic ai',
    'ai agents',
    'llm',
    'rag',
    'copilot',
    'mlops',
    'ai-powered',
    'ai transformation',
  ],
  'Cloud & DevOps': [
    'cloud',
    'devops',
    'kubernetes',
    'terraform',
    'ci/cd',
    'cloud migration',
    'platform engineering',
    'infrastructure',
    'site reliability',
  ],
  'Mobile App Development': [
    'mobile app',
    'mobile development',
    'ios',
    'android',
    'react native',
    'flutter',
    'cross-platform',
  ],
};

const TECH_PATTERNS: Record<string, { htmlTokens?: string[]; textTerms: string[] }> = {
  React: { htmlTokens: ['react', 'data-reactroot'], textTerms: ['react.js', 'reactjs', ' react '] },
  'Next.js': { htmlTokens: ['__next_data__', '/_next/'], textTerms: ['next.js', 'nextjs'] },
  TypeScript: { textTerms: ['typescript'] },
  'Node.js': { textTerms: ['node.js', 'nodejs'] },
  Python: { textTerms: ['python', 'django', 'fastapi'] },
  PostgreSQL: { textTerms: ['postgresql', 'postgres'] },
  'OpenAI API': { textTerms: ['openai', 'chatgpt', 'gpt-4'] },
  LangChain: { textTerms: ['langchain', 'langgraph'] },
  AWS: { htmlTokens: ['amazonaws.com'], textTerms: [' aws ', 'amazon web services'] },
  Figma: { textTerms: ['figma'] },
  'Tailwind CSS': { htmlTokens: ['tailwind'], textTerms: ['tailwind css', 'tailwindcss'] },
  Flutter: { textTerms: ['flutter'] },
};

export async function analyzeRealCompanyWebsite(
  rawUrl: string,
  options: ExtractOptions = {},
  aiConfig: AiRequestConfig = {}
): Promise<LiveAnalysisResult> {
  const fetched = await fetchPublicHtml(rawUrl, options);
  if (!fetched.ok) return fetched;

  const meta = parseHtmlMetadata(fetched.html, fetched.finalUrl);
  const $ = cheerio.load(fetched.html);

  const primaryHeadline =
    $('h1')
      .first()
      .text()
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 220) || null;

  const keyHeadings: string[] = [];
  $('h1, h2, h3').each((_idx, el) => {
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (text.length >= 4 && text.length <= 140 && !keyHeadings.includes(text)) {
      keyHeadings.push(text);
    }
  });
  const topHeadings = keyHeadings.slice(0, 12);

  const rawHtmlLower = fetched.html.toLowerCase();
  $('script, style, noscript, svg').remove();
  const visibleText = $('body').text().replace(/\s+/g, ' ').trim();
  const searchableText = ` ${meta.pageTitle || ''} ${meta.metaDescription || ''} ${topHeadings.join(' ')} ${visibleText.slice(0, 30000)} `.toLowerCase();

  const [dbServices, dbTechnologies] = await Promise.all([
    prisma.serviceCategory.findMany({ orderBy: { name: 'asc' } }),
    prisma.technology.findMany({ orderBy: { name: 'asc' } }),
  ]);

  const detectedServices: DetectedSignal[] = [];
  for (const svc of dbServices) {
    const terms = SERVICE_KEYWORDS[svc.name] ?? [svc.name.toLowerCase()];
    const matched = terms.filter((t) => searchableText.includes(t));
    if (matched.length > 0) {
      detectedServices.push({
        id: svc.id,
        name: svc.name,
        matchedTerms: matched.map((m) => m.trim()).slice(0, 5),
        confidence: matched.length >= 2 ? 'HIGH' : 'MEDIUM',
      });
    }
  }

  const detectedTechnologies: DetectedSignal[] = [];
  for (const tech of dbTechnologies) {
    const rule = TECH_PATTERNS[tech.name] ?? { textTerms: [tech.name.toLowerCase()] };
    const matched: string[] = [];
    for (const token of rule.htmlTokens ?? []) {
      if (rawHtmlLower.includes(token)) matched.push(`html:${token}`);
    }
    for (const term of rule.textTerms) {
      if (searchableText.includes(term)) matched.push(term.trim());
    }
    if (matched.length > 0) {
      detectedTechnologies.push({
        id: tech.id,
        name: tech.name,
        matchedTerms: Array.from(new Set(matched)).slice(0, 4),
        confidence: matched.length >= 2 ? 'HIGH' : 'MEDIUM',
      });
    }
  }

  const detectedServiceNames = new Set(detectedServices.map((s) => s.name));
  const headToHeadServices = BASIXERA_CORE_PILLARS.filter((p) => detectedServiceNames.has(p));
  const differentiationGaps = BASIXERA_CORE_PILLARS.filter((p) => !detectedServiceNames.has(p));
  const adjacentCapabilities = detectedServices
    .map((s) => s.name)
    .filter((name) => !BASIXERA_CORE_PILLARS.includes(name));

  const overlapScorePercent = Math.round(
    (headToHeadServices.length / BASIXERA_CORE_PILLARS.length) * 100
  );

  const host = new URL(fetched.finalUrl).hostname.replace(/^www\./, '');
  const summary =
    headToHeadServices.length > 0
      ? `${host} overlaps with ${overlapScorePercent}% of BASIXERA TECH core services (${headToHeadServices.join(', ')}).${
          differentiationGaps.length > 0
            ? ` Its homepage does not emphasize ${differentiationGaps.join(', ')}.`
            : ' It competes across all four core BASIXERA TECH services.'
        }`
      : `No static service keywords matched on ${host}. The page may render its content with client-side JavaScript.`;

  const suggestedResearchFindings = [
    `Live homepage check of ${fetched.finalUrl}. Title: "${meta.pageTitle || primaryHeadline || host}".`,
    detectedServices.length > 0
      ? `Services mentioned on the page: ${detectedServices.map((s) => s.name).join(', ')}.`
      : 'No static service keywords matched on the landing page.',
    detectedTechnologies.length > 0
      ? `Technology signals detected: ${detectedTechnologies.map((t) => t.name).join(', ')}.`
      : 'No technology fingerprints were found in the static HTML.',
  ].join(' ');

  const suggestedResearchObservations =
    differentiationGaps.length > 0
      ? `Core service overlap is ${overlapScorePercent}%. BASIXERA TECH can lead with ${differentiationGaps.join(', ')}, which ${host} does not feature on its homepage.`
      : `Core service overlap is ${overlapScorePercent}% across all four BASIXERA TECH services. Compete on turnaround speed, fixed-scope sprints, or vertical specialization.`;

  const aiIntelligence = await runRealtimeAiAnalysis(
    {
      url: fetched.finalUrl,
      pageTitle: meta.pageTitle,
      metaDescription: meta.metaDescription,
      primaryHeadline,
      keyHeadings: topHeadings,
      visibleTextExcerpt: visibleText,
      availableServices: dbServices.map((s) => s.name),
      availableTechnologies: dbTechnologies.map((t) => t.name),
      heuristicServices: detectedServices.map((s) => s.name),
      heuristicTechnologies: detectedTechnologies.map((t) => t.name),
    },
    aiConfig
  );

  // Merge AI-recommended services & technologies into detected lists when they match DB records
  if (aiIntelligence && aiIntelligence.providerUsed !== 'heuristic') {
    for (const svcName of aiIntelligence.recommendedServices) {
      const match = dbServices.find((s) => s.name.toLowerCase() === svcName.toLowerCase());
      if (match && !detectedServices.some((d) => d.id === match.id)) {
        detectedServices.push({
          id: match.id,
          name: match.name,
          matchedTerms: [`ai:${aiIntelligence.providerUsed}`],
          confidence: 'HIGH',
        });
      }
    }
    for (const techName of aiIntelligence.recommendedTechnologies) {
      const match = dbTechnologies.find((t) => t.name.toLowerCase() === techName.toLowerCase());
      if (match && !detectedTechnologies.some((d) => d.id === match.id)) {
        detectedTechnologies.push({
          id: match.id,
          name: match.name,
          matchedTerms: [`ai:${aiIntelligence.providerUsed}`],
          confidence: 'HIGH',
        });
      }
    }
  }

  const finalDetectedServiceNames = new Set(detectedServices.map((s) => s.name));
  const finalHeadToHead = BASIXERA_CORE_PILLARS.filter((p) => finalDetectedServiceNames.has(p));
  const finalGaps = BASIXERA_CORE_PILLARS.filter((p) => !finalDetectedServiceNames.has(p));
  const finalAdjacent = detectedServices
    .map((s) => s.name)
    .filter((name) => !BASIXERA_CORE_PILLARS.includes(name));
  const finalOverlap = Math.round((finalHeadToHead.length / BASIXERA_CORE_PILLARS.length) * 100);

  const suggestedDescription =
    (aiIntelligence && aiIntelligence.providerUsed !== 'heuristic' && aiIntelligence.positioningSummary) ||
    meta.metaDescription ||
    (primaryHeadline ? `${primaryHeadline}${topHeadings[1] ? `. ${topHeadings[1]}` : ''}` : null);

  return {
    ok: true,
    data: {
      url: fetched.url,
      finalUrl: fetched.finalUrl,
      statusCode: fetched.statusCode,
      analyzedAt: new Date().toISOString(),
      pageTitle: meta.pageTitle,
      metaDescription: meta.metaDescription,
      canonicalUrl: meta.canonicalUrl,
      primaryHeadline,
      keyHeadings: topHeadings,
      suggestedDescription,
      detectedServices,
      detectedTechnologies,
      aiIntelligence,
      basixeraComparison: {
        corePillars: BASIXERA_CORE_PILLARS,
        overlapScorePercent: finalOverlap,
        headToHeadServices: finalHeadToHead,
        differentiationGaps: finalGaps,
        adjacentCapabilities: finalAdjacent,
        summary:
          (aiIntelligence && aiIntelligence.providerUsed !== 'heuristic' && aiIntelligence.positioningSummary) ||
          summary,
        suggestedResearchFindings:
          (aiIntelligence && aiIntelligence.providerUsed !== 'heuristic' && aiIntelligence.researchFindings) ||
          suggestedResearchFindings,
        suggestedResearchObservations:
          (aiIntelligence && aiIntelligence.providerUsed !== 'heuristic' && aiIntelligence.researchObservations) ||
          suggestedResearchObservations,
      },
    },
  };
}
