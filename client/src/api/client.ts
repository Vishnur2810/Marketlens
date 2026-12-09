import {
  CategoriesSummary,
  ComparisonResponse,
  Competitor,
  DashboardData,
  ExtractedMetadata,
  Industry,
  LiveWebsiteAnalysis,
  Opportunity,
  PaginatedResponse,
  ResearchNote,
  ServiceCategory,
  Technology,
  TrendTag,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '') + '/api';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      typeof body === 'object' && body && 'error' in body
        ? String((body as { error: unknown }).error)
        : `Request failed with status ${res.status}`;
    const code =
      typeof body === 'object' && body && 'code' in body
        ? String((body as { code: unknown }).code)
        : undefined;
    const details =
      typeof body === 'object' && body && 'details' in body
        ? (body as { details: unknown }).details
        : undefined;
    throw new ApiError(message, res.status, code, details);
  }

  return body as T;
}

function toQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // Categories / Taxonomies
  getCategoriesSummary: () => request<CategoriesSummary>('/categories/summary'),
  createIndustry: (data: { name: string; description?: string | null }) =>
    request<Industry>('/industries', { method: 'POST', body: JSON.stringify(data) }),
  deleteIndustry: (id: string) => request<void>(`/industries/${id}`, { method: 'DELETE' }),
  createService: (data: { name: string; description?: string | null }) =>
    request<ServiceCategory>('/services', { method: 'POST', body: JSON.stringify(data) }),
  deleteService: (id: string) => request<void>(`/services/${id}`, { method: 'DELETE' }),
  createTechnology: (data: { name: string; category?: string | null }) =>
    request<Technology>('/technologies', { method: 'POST', body: JSON.stringify(data) }),
  deleteTechnology: (id: string) => request<void>(`/technologies/${id}`, { method: 'DELETE' }),
  createTrend: (data: { name: string; description?: string | null }) =>
    request<TrendTag>('/trends', { method: 'POST', body: JSON.stringify(data) }),
  deleteTrend: (id: string) => request<void>(`/trends/${id}`, { method: 'DELETE' }),

  // Competitors
  listCompetitors: (params: Record<string, string | number | undefined> = {}) =>
    request<PaginatedResponse<Competitor>>(`/competitors${toQueryString(params)}`),
  getCompetitor: (id: string) => request<Competitor>(`/competitors/${id}`),
  createCompetitor: (payload: Record<string, unknown>) =>
    request<Competitor>('/competitors', { method: 'POST', body: JSON.stringify(payload) }),
  updateCompetitor: (id: string, payload: Record<string, unknown>) =>
    request<Competitor>(`/competitors/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteCompetitor: (id: string) => request<void>(`/competitors/${id}`, { method: 'DELETE' }),

  // Metadata Extraction & Live Company Website Analysis
  extractMetadata: (url: string) =>
    request<ExtractedMetadata>('/extract-metadata', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  getAiStatus: () =>
    request<{
      serverKeyConfigured: boolean;
      configuredProvider: string | null;
      supportedFreeProviders: string[];
    }>('/ai-status'),
  analyzeWebsite: (url: string) => {
    const savedKey = window.localStorage.getItem('marketlens-ai-key') || undefined;
    const savedProvider = window.localStorage.getItem('marketlens-ai-provider') || 'auto';
    return request<LiveWebsiteAnalysis>('/analyze-website', {
      method: 'POST',
      body: JSON.stringify({
        url,
        ...(savedKey ? { aiApiKey: savedKey, aiProvider: savedProvider } : {}),
      }),
    });
  },
  clearSampleData: () =>
    request<{
      message: string;
      deletedCompetitors: number;
      deletedNotes: number;
      deletedOpportunities: number;
    }>('/sample-data', { method: 'DELETE' }),

  // Research Notes
  listResearch: (params: Record<string, string | number | undefined> = {}) =>
    request<PaginatedResponse<ResearchNote>>(`/research${toQueryString(params)}`),
  getResearch: (id: string) => request<ResearchNote>(`/research/${id}`),
  createResearch: (payload: Record<string, unknown>) =>
    request<ResearchNote>('/research', { method: 'POST', body: JSON.stringify(payload) }),
  updateResearch: (id: string, payload: Record<string, unknown>) =>
    request<ResearchNote>(`/research/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteResearch: (id: string) => request<void>(`/research/${id}`, { method: 'DELETE' }),

  // Opportunities
  listOpportunities: (params: Record<string, string | number | undefined> = {}) =>
    request<PaginatedResponse<Opportunity>>(`/opportunities${toQueryString(params)}`),
  createOpportunity: (payload: Record<string, unknown>) =>
    request<Opportunity>('/opportunities', { method: 'POST', body: JSON.stringify(payload) }),
  updateOpportunity: (id: string, payload: Record<string, unknown>) =>
    request<Opportunity>(`/opportunities/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteOpportunity: (id: string) => request<void>(`/opportunities/${id}`, { method: 'DELETE' }),

  // Comparison & Dashboard & Reports
  compareCompetitors: (ids: string[]) =>
    request<ComparisonResponse>(`/compare?ids=${encodeURIComponent(ids.join(','))}`),
  getDashboard: () => request<DashboardData>('/dashboard'),
  previewReport: (payload: Record<string, unknown>) =>
    request<Record<string, unknown>>('/reports/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  downloadReportBlob: async (format: 'csv' | 'pdf', payload: Record<string, unknown>) => {
    const res = await fetch(`${API_BASE}/reports/export/${format}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new ApiError(
        (errBody as { error?: string }).error || `Export failed (${res.status})`,
        res.status
      );
    }
    return res.blob();
  },
};
