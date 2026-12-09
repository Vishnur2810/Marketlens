export type AiProviderName = 'gemini' | 'groq' | 'openrouter' | 'auto';

export interface AiAnalysisInput {
  url: string;
  pageTitle: string | null;
  metaDescription: string | null;
  primaryHeadline: string | null;
  keyHeadings: string[];
  visibleTextExcerpt: string;
  availableServices: string[];
  availableTechnologies: string[];
  heuristicServices: string[];
  heuristicTechnologies: string[];
}

export interface AiCompanyIntelligence {
  companyName: string | null;
  suggestedLocation: string | null;
  positioningSummary: string;
  targetAudience: string;
  pricingSignals: string;
  strengths: string[];
  weaknessesOrGaps: string[];
  basixeraOpportunity: string;
  recommendedServices: string[];
  recommendedTechnologies: string[];
  researchFindings: string;
  researchObservations: string;
  providerUsed: 'gemini' | 'groq' | 'openrouter' | 'heuristic';
  modelUsed: string;
  fallbackReason?: string;
}

export interface AiRequestConfig {
  provider?: AiProviderName;
  apiKey?: string;
}

function buildPrompt(input: AiAnalysisInput): string {
  return `You are a senior competitive intelligence analyst for BASIXERA TECH (which offers Website Development, UI/UX Design, Software Development, and AI Solutions).

Analyze this real public company website data scraped in real time. Ground every claim strictly in the provided text; if something is not mentioned, state "Not disclosed on homepage" instead of inventing facts.

Website URL: ${input.url}
Page Title: ${input.pageTitle || 'None'}
Meta Description: ${input.metaDescription || 'None'}
Primary H1: ${input.primaryHeadline || 'None'}
Key Headings: ${input.keyHeadings.join(' | ') || 'None'}
Heuristic Detected Services: ${input.heuristicServices.join(', ') || 'None'}
Heuristic Detected Tech: ${input.heuristicTechnologies.join(', ') || 'None'}
Allowed Service Categories: ${input.availableServices.join(', ')}
Allowed Technologies: ${input.availableTechnologies.join(', ')}

Visible Homepage Excerpt:
${input.visibleTextExcerpt.slice(0, 5500)}

Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "companyName": "string or null",
  "suggestedLocation": "string or null",
  "positioningSummary": "2 crisp factual sentences describing what they build and how they position themselves",
  "targetAudience": "who they sell to based on the site copy",
  "pricingSignals": "observed pricing or engagement model, or Not disclosed on homepage",
  "strengths": ["3 concrete strengths evidenced on the page"],
  "weaknessesOrGaps": ["3 specific positioning, service, or UX gaps BASIXERA TECH can exploit"],
  "basixeraOpportunity": "1 concrete service pitch BASIXERA TECH can offer to beat or differentiate from this competitor",
  "recommendedServices": ["subset of Allowed Service Categories that clearly apply"],
  "recommendedTechnologies": ["subset of Allowed Technologies that clearly apply"],
  "researchFindings": "concise 2-3 sentence factual field note citing what was observed on the live homepage",
  "researchObservations": "concise 1-2 sentence strategic takeaway for BASIXERA TECH"
}`;
}

function parseJsonResponse(raw: string): Record<string, unknown> {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('AI response did not contain a valid JSON object.');
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

function toStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  return val
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter(Boolean)
    .slice(0, 8);
}

async function callGemini(apiKey: string, prompt: string): Promise<{ text: string; model: string }> {
  const model = 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(18_000),
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.25,
        responseMimeType: 'application/json',
      },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini API returned empty content.');
  return { text, model };
}

async function callGroq(apiKey: string, prompt: string): Promise<{ text: string; model: string }> {
  const model = 'llama-3.3-70b-versatile';
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(18_000),
    body: JSON.stringify({
      model,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return strictly valid JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('Groq API returned empty content.');
  return { text, model };
}

async function callOpenRouter(
  apiKey: string,
  prompt: string
): Promise<{ text: string; model: string }> {
  const model = 'meta-llama/llama-3.3-70b-instruct:free';
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'MarketLens BASIXERA TECH',
    },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      model,
      temperature: 0.25,
      messages: [
        { role: 'system', content: 'Return strictly valid JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenRouter API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter API returned empty content.');
  return { text, model };
}

function resolveProvider(config: AiRequestConfig): {
  provider: 'gemini' | 'groq' | 'openrouter' | null;
  apiKey: string | null;
} {
  const reqKey = config.apiKey?.trim() || '';
  const reqProvider = config.provider || 'auto';

  if (reqKey) {
    if (reqProvider === 'gemini' || reqProvider === 'groq' || reqProvider === 'openrouter') {
      return { provider: reqProvider, apiKey: reqKey };
    }
    if (reqKey.startsWith('gsk_')) return { provider: 'groq', apiKey: reqKey };
    if (reqKey.startsWith('sk-or-')) return { provider: 'openrouter', apiKey: reqKey };
    return { provider: 'gemini', apiKey: reqKey };
  }

  if (reqProvider === 'gemini' && process.env.GEMINI_API_KEY) {
    return { provider: 'gemini', apiKey: process.env.GEMINI_API_KEY };
  }
  if (reqProvider === 'groq' && process.env.GROQ_API_KEY) {
    return { provider: 'groq', apiKey: process.env.GROQ_API_KEY };
  }
  if (reqProvider === 'openrouter' && process.env.OPENROUTER_API_KEY) {
    return { provider: 'openrouter', apiKey: process.env.OPENROUTER_API_KEY };
  }

  if (process.env.GEMINI_API_KEY) return { provider: 'gemini', apiKey: process.env.GEMINI_API_KEY };
  if (process.env.GROQ_API_KEY) return { provider: 'groq', apiKey: process.env.GROQ_API_KEY };
  if (process.env.OPENROUTER_API_KEY) {
    return { provider: 'openrouter', apiKey: process.env.OPENROUTER_API_KEY };
  }
  return { provider: null, apiKey: null };
}

export async function runRealtimeAiAnalysis(
  input: AiAnalysisInput,
  config: AiRequestConfig = {}
): Promise<AiCompanyIntelligence | null> {
  const { provider, apiKey } = resolveProvider(config);
  if (!provider || !apiKey) {
    return null;
  }

  const prompt = buildPrompt(input);
  try {
    const result =
      provider === 'gemini'
        ? await callGemini(apiKey, prompt)
        : provider === 'groq'
          ? await callGroq(apiKey, prompt)
          : await callOpenRouter(apiKey, prompt);

    const parsed = parseJsonResponse(result.text);
    return {
      companyName: typeof parsed.companyName === 'string' ? parsed.companyName.trim() : null,
      suggestedLocation:
        typeof parsed.suggestedLocation === 'string' ? parsed.suggestedLocation.trim() : null,
      positioningSummary:
        typeof parsed.positioningSummary === 'string' && parsed.positioningSummary.trim()
          ? parsed.positioningSummary.trim()
          : input.metaDescription || 'Live website analyzed via AI.',
      targetAudience:
        typeof parsed.targetAudience === 'string' && parsed.targetAudience.trim()
          ? parsed.targetAudience.trim()
          : 'Not disclosed on homepage',
      pricingSignals:
        typeof parsed.pricingSignals === 'string' && parsed.pricingSignals.trim()
          ? parsed.pricingSignals.trim()
          : 'Not disclosed on homepage',
      strengths: toStringArray(parsed.strengths),
      weaknessesOrGaps: toStringArray(parsed.weaknessesOrGaps),
      basixeraOpportunity:
        typeof parsed.basixeraOpportunity === 'string' && parsed.basixeraOpportunity.trim()
          ? parsed.basixeraOpportunity.trim()
          : 'Differentiate with fixed-scope UI/UX + AI delivery sprints.',
      recommendedServices: toStringArray(parsed.recommendedServices),
      recommendedTechnologies: toStringArray(parsed.recommendedTechnologies),
      researchFindings:
        typeof parsed.researchFindings === 'string' && parsed.researchFindings.trim()
          ? parsed.researchFindings.trim()
          : '',
      researchObservations:
        typeof parsed.researchObservations === 'string' && parsed.researchObservations.trim()
          ? parsed.researchObservations.trim()
          : '',
      providerUsed: provider,
      modelUsed: result.model,
    };
  } catch (err) {
    return {
      companyName: null,
      suggestedLocation: null,
      positioningSummary: input.metaDescription || 'Fallback heuristic analysis completed.',
      targetAudience: 'Not disclosed on homepage',
      pricingSignals: 'Not disclosed on homepage',
      strengths: [],
      weaknessesOrGaps: [],
      basixeraOpportunity: '',
      recommendedServices: [],
      recommendedTechnologies: [],
      researchFindings: '',
      researchObservations: '',
      providerUsed: 'heuristic',
      modelUsed: 'keyword-extractor',
      fallbackReason: err instanceof Error ? err.message : 'AI provider call failed.',
    };
  }
}
