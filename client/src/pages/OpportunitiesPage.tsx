import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Loader2, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import {
  CategoriesSummary,
  Opportunity,
  OpportunityPriority,
  OpportunityStatus,
  PaginationMeta,
  ResearchNote,
} from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import { EmptyState, ErrorBanner } from '../components/EmptyState';

const PRIORITY_STYLES: Record<OpportunityPriority, string> = {
  HIGH: 'bg-red-50 text-red-700 border-red-200',
  MEDIUM: 'bg-amber-50 text-amber-700 border-amber-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_STYLES: Record<OpportunityStatus, string> = {
  IDENTIFIED: 'bg-stone-200/80 text-stone-900 border-stone-300',
  EVALUATING: 'bg-purple-50 text-purple-700 border-purple-200',
  PLANNED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ARCHIVED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function OpportunitiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') || '';
  const industryId = searchParams.get('industryId') || '';
  const priority = searchParams.get('priority') || '';
  const status = searchParams.get('status') || '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [searchInput, setSearchInput] = useState(search);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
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
  const [allNotes, setAllNotes] = useState<ResearchNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [marketGap, setMarketGap] = useState('');
  const [proposedService, setProposedService] = useState('');
  const [formPriority, setFormPriority] = useState<OpportunityPriority>('MEDIUM');
  const [formStatus, setFormStatus] = useState<OpportunityStatus>('IDENTIFIED');
  const [formIndustryId, setFormIndustryId] = useState('');
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  useEffect(() => {
    Promise.all([api.getCategoriesSummary(), api.listResearch({ limit: 100 })])
      .then(([cats, notesRes]) => {
        setCategories(cats);
        setAllNotes(notesRes.data);
      })
      .catch(() => {});
  }, []);

  const fetchOpportunities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listOpportunities({
        search: search || undefined,
        industryId: industryId || undefined,
        priority: priority || undefined,
        status: status || undefined,
        page,
        limit: 10,
      });
      setOpportunities(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load opportunities.');
    } finally {
      setLoading(false);
    }
  }, [search, industryId, priority, status, page]);

  useEffect(() => {
    fetchOpportunities();
  }, [fetchOpportunities]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setTitle('');
    setMarketGap('');
    setProposedService('');
    setFormPriority('HIGH');
    setFormStatus('IDENTIFIED');
    setFormIndustryId(categories.industries[0]?.id || '');
    setSelectedNoteIds([]);
    setFormOpen(true);
  };

  const openEdit = (opp: Opportunity) => {
    setEditing(opp);
    setFormError(null);
    setTitle(opp.title);
    setMarketGap(opp.marketGap);
    setProposedService(opp.proposedService);
    setFormPriority(opp.priority);
    setFormStatus(opp.status);
    setFormIndustryId(opp.industryId || '');
    setSelectedNoteIds(opp.supportingNotes.map((sn) => sn.researchNoteId));
    setFormOpen(true);
  };

  const toggleNote = (id: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedNoteIds.length === 0) {
      setFormError('Select at least one supporting research note to back this opportunity.');
      return;
    }
    setFormError(null);
    setSubmitting(true);

    const payload = {
      title: title.trim(),
      marketGap: marketGap.trim(),
      proposedService: proposedService.trim(),
      priority: formPriority,
      status: formStatus,
      industryId: formIndustryId || null,
      supportingNoteIds: selectedNoteIds,
    };

    try {
      if (editing) await api.updateOpportunity(editing.id, payload);
      else await api.createOpportunity(payload);
      setFormOpen(false);
      fetchOpportunities();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save opportunity.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (opp: Opportunity) => {
    if (!window.confirm(`Delete opportunity "${opp.title}"?`)) return;
    try {
      await api.deleteOpportunity(opp.id);
      fetchOpportunities();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete opportunity.');
    }
  };

  const hasFilters = Boolean(search || industryId || priority || status);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-[40px] font-medium tracking-tight text-white leading-none">Opportunity Register</h1>
          <p className="text-sm text-white/70 mt-2 font-light">
            Track market gaps and proposed BASIXERA TECH services backed by verified research notes.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 rounded-lg obsidian-pill px-5 py-2.5 text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Log Opportunity
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-xl bento-surface p-4 shadow-subtle flex flex-col lg:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateParam('search', searchInput.trim());
          }}
          className="relative flex-1"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onBlur={() => {
              if (searchInput.trim() !== search) updateParam('search', searchInput.trim());
            }}
            placeholder="Search opportunities, gaps, proposed services..."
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
          value={priority}
          onChange={(e) => updateParam('priority', e.target.value)}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Priorities</option>
          <option value="HIGH">High Priority</option>
          <option value="MEDIUM">Medium Priority</option>
          <option value="LOW">Low Priority</option>
        </select>

        <select
          value={status}
          onChange={(e) => updateParam('status', e.target.value)}
          className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="IDENTIFIED">Identified</option>
          <option value="EVALUATING">Evaluating</option>
          <option value="PLANNED">Planned</option>
          <option value="ARCHIVED">Archived</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setSearchParams({});
            }}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-stone-900 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchOpportunities} />}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : opportunities.length === 0 ? (
        <EmptyState
          title="No opportunities logged"
          description="Turn competitor insights and research notes into actionable service offerings."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg obsidian-pill px-4 py-2 text-sm font-medium"
            >
              Log First Opportunity
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {opportunities.map((opp) => (
            <div
              key={opp.id}
              className="rounded-xl bento-surface p-5 shadow-subtle space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{opp.title}</h3>
                    <SampleDataBadge isSampleData={opp.isSampleData} compact />
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 text-xs font-medium ${PRIORITY_STYLES[opp.priority]}`}
                    >
                      {opp.priority}
                    </span>
                    <span
                      className={`rounded-lg border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[opp.status]}`}
                    >
                      {opp.status}
                    </span>
                    {opp.industry && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        {opp.industry.name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(opp)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(opp)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="rounded-lg bg-slate-50 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Market Gap
                  </div>
                  <p className="text-slate-700">{opp.marketGap}</p>
                </div>
                <div className="rounded-lg bg-stone-100/80 p-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-stone-800 mb-1">
                    Proposed BASIXERA TECH Service
                  </div>
                  <p className="text-slate-800">{opp.proposedService}</p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-medium text-slate-500 mb-1.5 inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Supporting Research Notes ({opp.supportingNotes.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {opp.supportingNotes.map((sn) => (
                    <span
                      key={sn.researchNoteId}
                      className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                    >
                      {sn.researchNote.title}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}

          <Pagination
            pagination={pagination}
            onPageChange={(next) => updateParam('page', String(next))}
          />
        </div>
      )}

      {/* Create / Edit Opportunity Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Opportunity' : 'Log Market Opportunity'}
        subtitle="Every opportunity must link to at least one supporting research note."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Opportunity Title *
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Priority *</label>
              <select
                value={formPriority}
                onChange={(e) => setFormPriority(e.target.value as OpportunityPriority)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="HIGH">HIGH</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="LOW">LOW</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status *</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as OpportunityStatus)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="IDENTIFIED">IDENTIFIED</option>
                <option value="EVALUATING">EVALUATING</option>
                <option value="PLANNED">PLANNED</option>
                <option value="ARCHIVED">ARCHIVED</option>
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
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Market Gap *</label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={marketGap}
              onChange={(e) => setMarketGap(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Proposed Service *
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={proposedService}
              onChange={(e) => setProposedService(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Supporting Research Notes * ({selectedNoteIds.length} selected)
            </label>
            {allNotes.length === 0 ? (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                No research notes exist yet. Create a research note first before logging an opportunity.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                {allNotes.map((n) => (
                  <label
                    key={n.id}
                    className="flex items-start gap-2.5 p-2.5 text-sm hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedNoteIds.includes(n.id)}
                      onChange={() => toggleNote(n.id)}
                      className="mt-1 rounded border-slate-300"
                    />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900">{n.title}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(n.researchDate).toLocaleDateString()}
                        {n.competitor ? ` • ${n.competitor.name}` : ''}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            )}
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
              {editing ? 'Save Changes' : 'Create Opportunity'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
