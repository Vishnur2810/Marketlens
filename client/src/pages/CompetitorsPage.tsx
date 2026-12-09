import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  ExternalLink,
  Eye,
  GitCompareArrows,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { CategoriesSummary, Competitor, PaginationMeta } from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { CompanyLogo } from '../components/CompanyLogo';
import { Pagination } from '../components/Pagination';
import { EmptyState, ErrorBanner } from '../components/EmptyState';
import { CompetitorFormModal } from '../components/CompetitorFormModal';

export function CompetitorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const industryId = searchParams.get('industryId') || '';
  const serviceCategoryId = searchParams.get('serviceCategoryId') || '';
  const technologyId = searchParams.get('technologyId') || '';
  const isSampleData = searchParams.get('isSampleData') || '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [categories, setCategories] = useState<CategoriesSummary>({
    industries: [],
    serviceCategories: [],
    technologies: [],
    trendTags: [],
  });
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [clearingSample, setClearingSample] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Competitor | null>(null);
  const [quickLook, setQuickLook] = useState<Competitor | null>(null);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  useEffect(() => {
    api
      .getCategoriesSummary()
      .then(setCategories)
      .catch(() => {
        /* handled on main load */
      });
  }, []);

  const fetchCompetitors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listCompetitors({
        search: search || undefined,
        industryId: industryId || undefined,
        serviceCategoryId: serviceCategoryId || undefined,
        technologyId: technologyId || undefined,
        isSampleData: isSampleData || undefined,
        page,
        limit: 12,
      });
      setCompetitors(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load competitors.');
    } finally {
      setLoading(false);
    }
  }, [search, industryId, serviceCategoryId, technologyId, isSampleData, page]);

  useEffect(() => {
    fetchCompetitors();
  }, [fetchCompetitors]);

  const handleDelete = async (comp: Competitor) => {
    if (!window.confirm(`Delete competitor "${comp.name}"? Linked research notes will be kept.`)) {
      return;
    }
    try {
      await api.deleteCompetitor(comp.id);
      if (quickLook?.id === comp.id) setQuickLook(null);
      fetchCompetitors();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete competitor.');
    }
  };

  const handleClearSampleData = async () => {
    if (
      !window.confirm(
        'Remove all labeled Sample Data competitors, notes, and opportunities? Your real records and categories will be kept.'
      )
    ) {
      return;
    }
    setClearingSample(true);
    try {
      const res = await api.clearSampleData();
      setWarningBanner(
        `Removed ${res.deletedCompetitors} sample competitors, ${res.deletedNotes} sample notes, and ${res.deletedOpportunities} sample opportunities.`
      );
      fetchCompetitors();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to clear sample data.');
    } finally {
      setClearingSample(false);
    }
  };

  const hasActiveFilters = Boolean(
    search || industryId || serviceCategoryId || technologyId || isSampleData
  );
  const hasSampleRows = competitors.some((c) => c.isSampleData);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-[42px] font-medium tracking-tight text-white leading-none">
            Competitors
          </h1>
          <p className="text-sm text-white/70 mt-2 font-light">
            {pagination.total} tracked profiles with live website analysis and service tagging
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasSampleRows && (
            <button
              type="button"
              disabled={clearingSample}
              onClick={handleClearSampleData}
              className="inline-flex items-center gap-1.5 rounded-lg smoked-pill px-4 py-2 text-[13px] font-medium text-white disabled:opacity-60"
            >
              <Trash2 className="w-4 h-4" />
              {clearingSample ? 'Clearing...' : 'Clear Sample'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg obsidian-pill px-5 py-2 text-[13px] font-medium"
          >
            <Plus className="w-4 h-4" /> Add Competitor
          </button>
        </div>
      </div>

      {warningBanner && (
        <div className="rounded-xl smoked-glass px-4 py-3 text-sm text-white flex items-center justify-between">
          <span>{warningBanner}</span>
          <button
            type="button"
            onClick={() => setWarningBanner(null)}
            className="text-xs font-semibold underline ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Smoked Glass Filter Bar */}
      <div className="rounded-2xl smoked-glass p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('search', searchInput.trim());
            }}
            className="relative lg:col-span-2"
          >
            <Search className="w-4 h-4 text-white/60 absolute left-3.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onBlur={() => {
                if (searchInput.trim() !== search) updateParam('search', searchInput.trim());
              }}
              placeholder="Search name, location, URL, or overview..."
              className="w-full rounded-lg recessed-well pl-10 pr-4 py-2 text-sm text-white placeholder:text-white/55"
            />
          </form>

          <select
            value={industryId}
            onChange={(e) => updateParam('industryId', e.target.value)}
            className="rounded-lg recessed-well px-3.5 py-2 text-sm text-white"
            aria-label="Filter by industry"
          >
            <option value="" className="text-black">
              All Industries
            </option>
            {categories.industries.map((ind) => (
              <option key={ind.id} value={ind.id} className="text-black">
                {ind.name}
              </option>
            ))}
          </select>

          <select
            value={serviceCategoryId}
            onChange={(e) => updateParam('serviceCategoryId', e.target.value)}
            className="rounded-lg recessed-well px-3.5 py-2 text-sm text-white"
            aria-label="Filter by service category"
          >
            <option value="" className="text-black">
              All Services
            </option>
            {categories.serviceCategories.map((svc) => (
              <option key={svc.id} value={svc.id} className="text-black">
                {svc.name}
              </option>
            ))}
          </select>

          <select
            value={technologyId}
            onChange={(e) => updateParam('technologyId', e.target.value)}
            className="rounded-lg recessed-well px-3.5 py-2 text-sm text-white"
            aria-label="Filter by technology"
          >
            <option value="" className="text-black">
              All Technologies
            </option>
            {categories.technologies.map((t) => (
              <option key={t.id} value={t.id} className="text-black">
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="inline-flex items-center gap-1 rounded-xl recessed-well p-1 text-xs">
            {[
              { label: 'All Sources', val: '' },
              { label: 'Live', val: 'false' },
              { label: 'Sample', val: 'true' },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => updateParam('isSampleData', opt.val)}
                className={`rounded-lg px-3.5 py-1 font-medium transition-all ${
                  isSampleData === opt.val ? 'obsidian-pill' : 'text-white/75 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-white/85 hover:text-white"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset filters
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchCompetitors} />}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-52 rounded-2xl bg-white/10 animate-pulse" />
          ))}
        </div>
      ) : competitors.length === 0 ? (
        <EmptyState
          title="No competitors match your filters"
          description={
            hasActiveFilters
              ? 'Try widening your search criteria or resetting active filters.'
              : 'Add a real competitor URL to analyze their website and services.'
          }
          action={
            hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg smoked-pill px-4 py-2 text-sm font-medium text-white"
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setModalOpen(true);
                }}
                className="rounded-lg obsidian-pill px-5 py-2 text-sm font-medium"
              >
                Add First Competitor
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {competitors.map((comp) => {
              const serviceNames = comp.services.map((s) =>
                s.serviceCategory.name.replace(' Development', '').replace(' Solutions', '')
              );
              const techNames = comp.technologies.map((t) => t.technology.name);

              return (
                <article
                  key={comp.id}
                  className="group smoked-glass rounded-2xl p-6 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <CompanyLogo name={comp.name} websiteUrl={comp.websiteUrl} size="md" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              to={`/competitors/${comp.id}`}
                              className="font-display text-[22px] font-medium text-white hover:text-stone-200 transition-colors truncate"
                            >
                              {comp.name}
                            </Link>
                            <SampleDataBadge isSampleData={comp.isSampleData} compact />
                          </div>
                          <div className="text-xs text-white/65 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="font-medium text-stone-200">{comp.industry.name}</span>
                            <span className="text-white/35">·</span>
                            <span>{comp.location}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => setQuickLook(comp)}
                          className="rounded-lg p-2 text-white/75 hover:bg-white/15 hover:text-white transition-colors"
                          title="Quick Look"
                          aria-label={`Quick look ${comp.name}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(comp);
                            setModalOpen(true);
                          }}
                          className="rounded-lg p-2 text-white/75 hover:bg-white/15 hover:text-white transition-colors"
                          title="Edit competitor"
                          aria-label={`Edit ${comp.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(comp)}
                          className="rounded-lg p-2 text-white/75 hover:bg-black/40 hover:text-white transition-colors"
                          title="Delete competitor"
                          aria-label={`Delete ${comp.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-[13.5px] text-white/80 leading-relaxed line-clamp-2 font-light">
                      {comp.description}
                    </p>

                    {/* Clean Typographic Capability & Stack Lines (no 10-pill clutter) */}
                    <div className="rounded-xl recessed-well px-3.5 py-2.5 space-y-1.5 text-xs">
                      {serviceNames.length > 0 && (
                        <div className="flex items-baseline gap-2">
                          <span className="text-[10.5px] uppercase tracking-[0.12em] text-white/50 shrink-0 w-16">
                            Services
                          </span>
                          <span className="text-white/90 font-medium truncate">
                            {serviceNames.join(' · ')}
                          </span>
                        </div>
                      )}
                      {techNames.length > 0 && (
                        <div className="flex items-baseline gap-2">
                          <span className="text-[10.5px] uppercase tracking-[0.12em] text-white/50 shrink-0 w-16">
                            Stack
                          </span>
                          <span className="font-mono text-[11.5px] text-stone-200/90 truncate">
                            {techNames.slice(0, 4).join(' · ')}
                            {techNames.length > 4 ? ` +${techNames.length - 4}` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/12 text-xs">
                    <a
                      href={comp.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11.5px] text-white/70 hover:text-white truncate max-w-[52%] transition-colors"
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      <span className="truncate">{comp.websiteUrl.replace(/^https?:\/\//, '')}</span>
                    </a>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-[11px] text-white/60 tabular-nums">
                        {comp._count.researchNotes}{' '}
                        {comp._count.researchNotes === 1 ? 'note' : 'notes'}
                      </span>
                      <Link
                        to={`/competitors/${comp.id}`}
                        className="inline-flex items-center gap-1 rounded-lg obsidian-pill px-3.5 py-1.5 font-medium"
                      >
                        Inspect <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={(nextPage) => updateParam('page', String(nextPage))}
          />
        </div>
      )}

      {/* Apple-Style Slide-Over Quick Look Smoked-Glass Sheet */}
      {quickLook && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm"
          onClick={() => setQuickLook(null)}
        >
          <aside
            className="w-full max-w-md h-full smoked-dock border-l border-white/25 p-6 sm:p-7 overflow-y-auto flex flex-col justify-between gap-6 animate-modal-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-black border border-white/25 flex items-center justify-center font-display text-base font-semibold text-white">
                    {quickLook.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-medium text-white leading-tight">
                      {quickLook.name}
                    </h2>
                    <p className="text-xs text-stone-300 mt-0.5">
                      {quickLook.industry.name} · {quickLook.location}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickLook(null)}
                  className="w-8 h-8 rounded-lg smoked-pill flex items-center justify-center text-white/80 hover:text-white"
                  aria-label="Close Quick Look"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-sm text-white/85 leading-relaxed font-light">
                {quickLook.description}
              </p>

              <div className="space-y-3">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-stone-300">
                  Service Pillars
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickLook.services.map((s) => (
                    <span
                      key={s.serviceCategoryId}
                      className="rounded-lg bg-white/15 border border-white/25 px-3 py-1 text-xs font-medium text-white"
                    >
                      {s.serviceCategory.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-stone-300">
                  Technology Stack
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickLook.technologies.map((t) => (
                    <span
                      key={t.technologyId}
                      className="rounded-lg bg-black/45 border border-white/15 px-3 py-1 text-xs font-mono text-stone-200"
                    >
                      {t.technology.name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/15 flex items-center gap-2.5">
              <Link
                to={`/competitors/${quickLook.id}`}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg obsidian-pill py-2.5 text-sm font-medium"
              >
                Full Profile <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                to={`/compare?ids=${quickLook.id}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg smoked-pill px-4 py-2.5 text-sm font-medium text-white"
              >
                <GitCompareArrows className="w-4 h-4" /> Compare
              </Link>
            </div>
          </aside>
        </div>
      )}

      <CompetitorFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        categories={categories}
        editing={editing}
        onSaved={(saved) => {
          if (saved.warning) setWarningBanner(saved.warning);
          fetchCompetitors();
        }}
      />
    </div>
  );
}
