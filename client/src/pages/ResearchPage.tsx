import { CompanyLogo } from '../components/CompanyLogo';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar,
  ExternalLink,
  Eye,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { CategoriesSummary, Competitor, PaginationMeta, ResearchNote } from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { EmptyState, ErrorBanner } from '../components/EmptyState';

export function ResearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const competitorId = searchParams.get('competitorId') || '';
  const industryId = searchParams.get('industryId') || '';
  const serviceCategoryId = searchParams.get('serviceCategoryId') || '';
  const trendTagId = searchParams.get('trendTagId') || '';
  const fromDate = searchParams.get('fromDate') || '';
  const toDate = searchParams.get('toDate') || '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [notes, setNotes] = useState<ResearchNote[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [categories, setCategories] = useState<CategoriesSummary>({
    industries: [],
    serviceCategories: [],
    technologies: [],
    trendTags: [],
  });
  const [competitorsList, setCompetitorsList] = useState<Competitor[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Inspect modal
  const [inspecting, setInspecting] = useState<ResearchNote | null>(null);

  // Form modal
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ResearchNote | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [findings, setFindings] = useState('');
  const [observations, setObservations] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [researchDate, setResearchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formCompetitorId, setFormCompetitorId] = useState('');
  const [formIndustryId, setFormIndustryId] = useState('');
  const [formServiceId, setFormServiceId] = useState('');
  const [formTrendId, setFormTrendId] = useState('');

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  useEffect(() => {
    Promise.all([api.getCategoriesSummary(), api.listCompetitors({ limit: 100 })])
      .then(([cats, comps]) => {
        setCategories(cats);
        setCompetitorsList(comps.data);
      })
      .catch(() => {});
  }, []);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listResearch({
        search: search || undefined,
        competitorId: competitorId || undefined,
        industryId: industryId || undefined,
        serviceCategoryId: serviceCategoryId || undefined,
        trendTagId: trendTagId || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        page,
        limit: 10,
      });
      setNotes(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load research notes.');
    } finally {
      setLoading(false);
    }
  }, [search, competitorId, industryId, serviceCategoryId, trendTagId, fromDate, toDate, page]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setTitle('');
    setFindings('');
    setObservations('');
    setSourceUrl('');
    setResearchDate(new Date().toISOString().slice(0, 10));
    setFormCompetitorId('');
    setFormIndustryId('');
    setFormServiceId('');
    setFormTrendId('');
    setFormOpen(true);
  };

  const openEdit = (note: ResearchNote) => {
    setEditing(note);
    setFormError(null);
    setTitle(note.title);
    setFindings(note.findings);
    setObservations(note.observations);
    setSourceUrl(note.sourceUrl);
    setResearchDate(note.researchDate.slice(0, 10));
    setFormCompetitorId(note.competitorId || '');
    setFormIndustryId(note.industryId || '');
    setFormServiceId(note.serviceCategoryId || '');
    setFormTrendId(note.trendTagId || '');
    setFormOpen(true);
  };

  const handleInspect = async (noteId: string) => {
    try {
      const full = await api.getResearch(noteId);
      setInspecting(full);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load note details.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    const payload = {
      title: title.trim(),
      findings: findings.trim(),
      observations: observations.trim(),
      sourceUrl: sourceUrl.trim(),
      researchDate,
      competitorId: formCompetitorId || null,
      industryId: formIndustryId || null,
      serviceCategoryId: formServiceId || null,
      trendTagId: formTrendId || null,
    };

    try {
      if (editing) await api.updateResearch(editing.id, payload);
      else await api.createResearch(payload);
      setFormOpen(false);
      fetchNotes();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save research note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (note: ResearchNote) => {
    if (!window.confirm(`Delete research note "${note.title}"?`)) return;
    try {
      await api.deleteResearch(note.id);
      fetchNotes();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete research note.');
    }
  };

  const hasFilters = Boolean(
    search || competitorId || industryId || serviceCategoryId || trendTagId || fromDate || toDate
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-[40px] font-medium tracking-tight text-white leading-none">Research Workspace</h1>
          <p className="text-sm text-white/70 mt-2 font-light">
            Capture structured competitor findings, strategic observations, and cited source links.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-lg obsidian-pill px-5 py-2.5 text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> New Research Note
        </button>
      </div>

      {/* Multi-Facet Filter Panel */}
      <div className="rounded-xl bento-surface p-4 shadow-subtle space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam('search', searchInput.trim());
            }}
            className="relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onBlur={() => {
                if (searchInput.trim() !== search) updateParam('search', searchInput.trim());
              }}
              placeholder="Search title, findings, notes..."
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </form>

          <select
            value={industryId}
            onChange={(e) => updateParam('industryId', e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Industries</option>
            {categories.industries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>

          <select
            value={serviceCategoryId}
            onChange={(e) => updateParam('serviceCategoryId', e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Services</option>
            {categories.serviceCategories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={trendTagId}
            onChange={(e) => updateParam('trendTagId', e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Trends</option>
            {categories.trendTags.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              From:
              <input
                type="date"
                value={fromDate}
                onChange={(e) => updateParam('fromDate', e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              To:
              <input
                type="date"
                value={toDate}
                onChange={(e) => updateParam('toDate', e.target.value)}
                className="rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </label>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setSearchParams({});
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-stone-900 hover:underline"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset filters
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchNotes} />}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-2xl bento-tile animate-pulse" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <EmptyState
          title="No research notes found"
          description="Capture your first competitive intelligence note or adjust active filters."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg obsidian-pill px-4 py-2 text-sm font-medium"
            >
              Add Research Note
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {notes.map((note) => (
              <div
                key={note.id}
                className="rounded-2xl bento-surface p-5 shadow-subtle flex flex-col justify-between gap-3 hover:border-[#7C5CFF]/35 transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleInspect(note.id)}
                        className="text-left text-base font-semibold text-slate-900 hover:text-stone-900"
                      >
                        {note.title}
                      </button>
                      <SampleDataBadge isSampleData={note.isSampleData} compact />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(note.researchDate).toLocaleDateString()}
                      </span>
                      {note.competitor && (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 text-slate-700">
                          <CompanyLogo name={note.competitor.name} websiteUrl={note.competitor.websiteUrl} size="xs" />
                          <span>{note.competitor.name}</span>
                        </span>
                      )}
                      {note.industry && (
                        <span className="rounded bg-stone-200/70 px-2 py-0.5 text-stone-800">
                          {note.industry.name}
                        </span>
                      )}
                      {note.serviceCategory && (
                        <span className="rounded bg-stone-200/80 px-2 py-0.5 text-stone-800">
                          {note.serviceCategory.name}
                        </span>
                      )}
                      {note.trendTag && (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700">
                          #{note.trendTag.name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInspect(note.id)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Inspect full note"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(note)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      title="Edit note"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(note)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                      title="Delete note"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm text-slate-700 line-clamp-2">{note.findings}</p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                  <a
                    href={note.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-stone-900 hover:underline truncate max-w-md"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{note.sourceUrl}</span>
                  </a>
                  <span className="text-slate-500">
                    Linked to {note._count?.opportunities ?? 0}{' '}
                    {(note._count?.opportunities ?? 0) === 1 ? 'opportunity' : 'opportunities'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={(next) => updateParam('page', String(next))}
          />
        </div>
      )}

      {/* Inspect Full Research Note Modal */}
      <Modal
        open={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title={inspecting?.title || ''}
        subtitle={
          inspecting
            ? `Research Date: ${new Date(inspecting.researchDate).toLocaleDateString()}`
            : undefined
        }
      >
        {inspecting && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <SampleDataBadge isSampleData={inspecting.isSampleData} />
              {inspecting.competitor && (
                <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                  Competitor: {inspecting.competitor.name}
                </span>
              )}
              {inspecting.industry && (
                <span className="rounded-md bg-stone-200/70 px-2.5 py-1 text-xs font-medium text-stone-800">
                  {inspecting.industry.name}
                </span>
              )}
              {inspecting.trendTag && (
                <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                  Trend: {inspecting.trendTag.name}
                </span>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Key Findings
              </h4>
              <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                {inspecting.findings}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Researcher Observations (BASIXERA TECH Angle)
              </h4>
              <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                {inspecting.observations}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Source Reference
              </h4>
              <a
                href={inspecting.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-stone-900 hover:underline break-all"
              >
                <ExternalLink className="w-4 h-4 shrink-0" />
                {inspecting.sourceUrl}
              </a>
            </div>

            {inspecting.opportunities && inspecting.opportunities.length > 0 && (
              <div className="pt-3 border-t border-slate-200">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Supporting Opportunities ({inspecting.opportunities.length})
                </h4>
                <ul className="space-y-1.5">
                  {inspecting.opportunities.map((link) => (
                    <li
                      key={link.opportunity.id}
                      className="rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between"
                    >
                      <span className="font-medium text-slate-900">{link.opportunity.title}</span>
                      <span className="text-xs text-slate-500">
                        {link.opportunity.priority} • {link.opportunity.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create / Edit Research Note Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Research Note' : 'New Research Note'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Source URL *</label>
              <input
                type="url"
                required
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Research Date *
              </label>
              <input
                type="date"
                required
                value={researchDate}
                onChange={(e) => setResearchDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Findings *</label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={findings}
              onChange={(e) => setFindings(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Researcher Observations *
            </label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Competitor (optional)
              </label>
              <select
                value={formCompetitorId}
                onChange={(e) => setFormCompetitorId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {competitorsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Industry</label>
              <select
                value={formIndustryId}
                onChange={(e) => setFormIndustryId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {categories.industries.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Service Category
              </label>
              <select
                value={formServiceId}
                onChange={(e) => setFormServiceId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {categories.serviceCategories.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Technology Trend
              </label>
              <select
                value={formTrendId}
                onChange={(e) => setFormTrendId(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {categories.trendTags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg obsidian-pill px-5 py-2 text-sm font-medium disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {editing ? 'Save Changes' : 'Create Note'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
