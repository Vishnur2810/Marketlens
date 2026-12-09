export type OpportunityPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type OpportunityStatus = 'IDENTIFIED' | 'EVALUATING' | 'PLANNED' | 'ARCHIVED';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationMeta;
}

export interface Industry {
  id: string;
  name: string;
  description: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    competitors: number;
    researchNotes: number;
    opportunities: number;
  };
}

export interface ServiceCategory {
  id: string;
  name: string;
  description: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    competitors: number;
    researchNotes: number;
  };
}

export interface Technology {
  id: string;
  name: string;
  category: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    competitors: number;
  };
}

export interface TrendTag {
  id: string;
  name: string;
  description: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    researchNotes: number;
  };
}

export interface CategoriesSummary {
  industries: Industry[];
  serviceCategories: ServiceCategory[];
  technologies: Technology[];
  trendTags: TrendTag[];
}

export interface CompetitorServiceLink {
  competitorId: string;
  serviceCategoryId: string;
  tier: string | null;
  notes: string | null;
  serviceCategory: ServiceCategory;
}

export interface CompetitorTechnologyLink {
  competitorId: string;
  technologyId: string;
  notes: string | null;
  technology: Technology;
}

export interface Competitor {
  id: string;
  name: string;
  websiteUrl: string;
  industryId: string;
  location: string;
  description: string;
  pageTitle: string | null;
  metaDescription: string | null;
  lastExtractedAt: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  industry: Industry;
  services: CompetitorServiceLink[];
  technologies: CompetitorTechnologyLink[];
  _count: {
    researchNotes: number;
  };
  researchNotes?: ResearchNote[];
  warning?: string;
}

export interface ResearchNote {
  id: string;
  title: string;
  findings: string;
  observations: string;
  sourceUrl: string;
  researchDate: string;
  competitorId: string | null;
  industryId: string | null;
  serviceCategoryId: string | null;
  trendTagId: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  competitor?: { id: string; name: string; websiteUrl?: string; isSampleData?: boolean } | null;
  industry?: { id: string; name: string } | null;
  serviceCategory?: { id: string; name: string } | null;
  trendTag?: { id: string; name: string } | null;
  _count?: {
    opportunities: number;
  };
  opportunities?: Array<{
    opportunity: {
      id: string;
      title: string;
      priority: OpportunityPriority;
      status: OpportunityStatus;
      isSampleData: boolean;
    };
  }>;
}

export interface Opportunity {
  id: string;
  title: string;
  marketGap: string;
  proposedService: string;
  priority: OpportunityPriority;
  status: OpportunityStatus;
  industryId: string | null;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  industry?: Industry | null;
  supportingNotes: Array<{
    opportunityId: string;
    researchNoteId: string;
    researchNote: {
      id: string;
      title: string;
      researchDate: string;
      sourceUrl: string;
      isSampleData: boolean;
      competitor?: { id: string; name: string; websiteUrl?: string | null } | null;
    };
  }>;
}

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

export interface DetectedSignal {
  id: string;
  name: string;
  matchedTerms: string[];
  confidence: 'HIGH' | 'MEDIUM';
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

export interface DashboardData {
  generatedAt: string;
  kpis: {
    totalCompetitors: number;
    sampleCompetitorsCount: number;
    realCompetitorsCount: number;
    totalResearchNotes: number;
    totalOpportunities: number;
    totalIndustries: number;
  };
  industryDistribution: Array<{ industryId: string; name: string; count: number }>;
  topServices: Array<{ serviceCategoryId: string; name: string; count: number }>;
  topTechnologies: Array<{ technologyId: string; name: string; category: string | null; count: number }>;
  opportunitiesByStatus: Array<{ status: OpportunityStatus; count: number }>;
  opportunitiesByPriority: Array<{ priority: OpportunityPriority; count: number }>;
  recentResearch: ResearchNote[];
  recentOpportunities: Array<
    Opportunity & { _count: { supportingNotes: number } }
  >;
  trackedCompetitors?: Array<{
    id: string;
    name: string;
    websiteUrl: string;
    isSampleData: boolean;
    industry?: { name: string } | null;
  }>;
}

export interface ComparisonResponse {
  competitors: Competitor[];
  allServices: Array<{
    id: string;
    name: string;
    competitorIds: string[];
    count: number;
    sharedByAll: boolean;
  }>;
  allTechnologies: Array<{
    id: string;
    name: string;
    category: string | null;
    competitorIds: string[];
    count: number;
    sharedByAll: boolean;
  }>;
  summary: {
    commonServices: string[];
    partialServices: Array<{ name: string; count: number; outOf: number }>;
    uniqueServicesByCompetitor: Array<{
      competitorId: string;
      competitorName: string;
      services: string[];
    }>;
    unofferedCatalogServices: string[];
    commonTechnologies: string[];
    uniqueTechnologiesByCompetitor: Array<{
      competitorId: string;
      competitorName: string;
      technologies: string[];
    }>;
    totalResearchNotes: number;
  };
}
