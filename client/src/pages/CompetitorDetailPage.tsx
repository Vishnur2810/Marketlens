import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pencil,
  Radar,
  Trash2,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { CategoriesSummary, Competitor, LiveWebsiteAnalysis } from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { CompanyLogo } from '../components/CompanyLogo';
import { ErrorBanner } from '../components/EmptyState';
import { CompetitorFormModal } from '../components/CompetitorFormModal';

export function CompetitorDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [competitor, setCompetitor] = useState<Competitor | null>(null);
  const [categories, setCategories] = useState<CategoriesSummary>({
    industries: [],
    serviceCategories: [],
    technologies: [],
    trendTags: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<LiveWebsiteAnalysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [comp, cats] = await Promise.all([api.getCompetitor(id), api.getCategoriesSummary()]);
      setCompetitor(comp);
      setCategories(cats);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load competitor profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunLiveAnalysis = async () => {
    if (!competitor) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setNoteSavedMsg(null);
    try {
      const res = await api.analyzeWebsite(competitor.websiteUrl);
      setAnalysis(res);
    } catch (err) {
      setAnalysisError(
        err instanceof ApiError ? err.message : 'Could not analyze live website right now.'
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveAnalysisNote = async () => {
    if (!competitor || !analysis) return;
    setSavingNote(true);
    setNoteSavedMsg(null);
    try {
      await api.createResearch({
        title: `Live Website Analysis: ${competitor.name} (${analysis.basixeraComparison.overlapScorePercent}% Overlap)`,
        findings: analysis.basixeraComparison.suggestedResearchFindings,
        observations: analysis.basixeraComparison.suggestedResearchObservations,
        sourceUrl: analysis.finalUrl,
        researchDate: new Date().toISOString().slice(0, 10),
        competitorId: competitor.id,
        industryId: competitor.industryId,
      });
      setNoteSavedMsg('Saved live analysis as a new research note.');
      await loadData();
    } catch (err) {
      setAnalysisError(err instanceof ApiError ? err.message : 'Failed to save research note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!competitor) return;
    if (!window.confirm(`Delete "${competitor.name}"?`)) return;
    try {
      await api.deleteCompetitor(competitor.id);
      navigate('/competitors');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete competitor.');
    }
  };

  if (loading) {
    return <div className="h-72 rounded-2xl bg-white/60 animate-pulse" />;
  }

  if (error || !competitor) {
    return (
      <div className="space-y-4">
        <Link
          to="/competitors"
          className="inline-flex items-center gap-1.5 rounded-lg liquid-pill px-4 py-2 text-sm font-medium text-slate-700"
        >
          <ArrowLeft className="w-4 h-4" /> Competitors
        </Link>
        <ErrorBanner message={error || 'Competitor not found.'} onRetry={loadData} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Floating Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to="/competitors"
          className="inline-flex items-center gap-1.5 rounded-lg liquid-pill px-4 py-2 text-[13px] font-semibold text-slate-700"
        >
          <ArrowLeft className="w-4 h-4" /> Competitors
        </Link>

        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg liquid-glass p-1.5">
          <button
            type="button"
            disabled={analyzing}
            onClick={handleRunLiveAnalysis}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Radar className="w-4 h-4" />}
            {analyzing ? 'Analyzing...' : 'Run Live Analysis'}
          </button>
          <Link
            to={`/compare?ids=${competitor.id}`}
            className="rounded-lg px-3.5 py-2 text-[13px] font-medium text-slate-700 hover:bg-white/80 transition-colors"
          >
            Compare
          </Link>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg obsidian-pill px-4 py-2 text-[13px] font-medium transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
        </div>
      </div>

      {analysisError && <ErrorBanner message={analysisError} />}

      {/* Live Website Analysis Panel */}
      {analysis && (
        <section className="rounded-2xl bento-surface overflow-hidden shadow-elevated animate-page-in">
          <div className="bg-gradient-to-r from-[#0b1326] via-[#112142] to-[#0c3158] text-white px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="font-display text-4xl font-bold text-sky-300 tabular-nums leading-none">
                {analysis.basixeraComparison.overlapScorePercent}%
              </div>
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-sky-200/80">
                  Live Website Intelligence
                </div>
                <div className="text-sm font-medium text-white mt-0.5">
                  Service overlap with BASIXERA TECH core pillars
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={savingNote}
              onClick={handleSaveAnalysisNote}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60"
            >
              {savingNote ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <BookOpen className="w-3.5 h-3.5" />
              )}
              Save as Research Note
            </button>
          </div>

          <div className="p-6 space-y-5">
            {noteSavedMsg && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> {noteSavedMsg}
              </div>
            )}

            <p className="text-sm text-slate-700 leading-relaxed">
              {analysis.basixeraComparison.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                <div className="font-semibold uppercase tracking-wider text-[10.5px] text-slate-400">
                  Head-to-Head Services
                </div>
                {analysis.basixeraComparison.headToHeadServices.length === 0 ? (
                  <p className="text-slate-500">None detected in static HTML.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.basixeraComparison.headToHeadServices.map((s) => (
                      <span
                        key={s}
                        className="rounded-lg bg-coral-50 text-coral-600 px-2.5 py-0.5 font-semibold"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                <div className="font-semibold uppercase tracking-wider text-[10.5px] text-slate-400">
                  BASIXERA Differentiation Gaps
                </div>
                {analysis.basixeraComparison.differentiationGaps.length === 0 ? (
                  <p className="text-slate-500">Full 4-pillar overlap.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.basixeraComparison.differentiationGaps.map((g) => (
                      <span
                        key={g}
                        className="rounded-lg bg-emerald-50 text-emerald-700 px-2.5 py-0.5 font-semibold"
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                <div className="font-semibold uppercase tracking-wider text-[10.5px] text-slate-400">
                  Detected Tech Signals
                </div>
                {analysis.detectedTechnologies.length === 0 ? (
                  <p className="text-slate-500">No static HTML tech fingerprints detected.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.detectedTechnologies.map((t) => (
                      <span
                        key={t.id}
                        className="rounded-lg bg-white font-mono text-slate-700 px-2.5 py-0.5 shadow-subtle"
                      >
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {analysis.keyHeadings.length > 0 && (
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Live Homepage Headlines ({analysis.finalUrl})
                </div>
                <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                  {analysis.keyHeadings.slice(0, 6).map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Main Profile Bento Card */}
      <article className="bento-surface rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="pb-5 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-3.5">
            <CompanyLogo name={competitor.name} websiteUrl={competitor.websiteUrl} size="lg" />
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-none">
              {competitor.name}
            </h1>
            <SampleDataBadge isSampleData={competitor.isSampleData} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-500 mt-3">
            <span className="rounded-lg bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
              {competitor.industry.name}
            </span>
            <span className="text-xs font-medium text-slate-500">{competitor.location}</span>
            <a
              href={competitor.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs text-stone-900 hover:underline"
            >
              {competitor.websiteUrl}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <p className="text-[15px] text-slate-700 leading-relaxed max-w-3xl">
          {competitor.description}
        </p>

        {/* Extracted Website Metadata */}
        <div className="rounded-xl bg-slate-50/90 p-5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Extracted Website Metadata</span>
            {competitor.lastExtractedAt && (
              <span className="font-mono normal-case">
                Updated {new Date(competitor.lastExtractedAt).toLocaleDateString()}
              </span>
            )}
          </div>
          {competitor.pageTitle || competitor.metaDescription ? (
            <div className="space-y-1.5 text-sm">
              <div>
                <span className="font-semibold text-slate-600">Title: </span>
                <span className="text-slate-900">{competitor.pageTitle || 'None'}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-600">Description: </span>
                <span className="text-slate-700">{competitor.metaDescription || 'None'}</span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              No website metadata extracted yet. Run Live Analysis or Edit to extract.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-1">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-400 mb-3">
              Services Offered ({competitor.services.length})
            </h2>
            {competitor.services.length === 0 ? (
              <p className="text-sm text-slate-500">No services assigned.</p>
            ) : (
              <div className="space-y-2">
                {competitor.services.map((s) => (
                  <div
                    key={s.serviceCategoryId}
                    className="rounded-xl bg-slate-50/90 px-4 py-3 text-sm flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{s.serviceCategory.name}</div>
                      {s.notes && <div className="text-xs text-slate-500 mt-0.5">{s.notes}</div>}
                    </div>
                    {s.tier && (
                      <span className="rounded-lg bg-stone-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-stone-800 shrink-0">
                        {s.tier}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-400 mb-3">
              Technology Stack ({competitor.technologies.length})
            </h2>
            {competitor.technologies.length === 0 ? (
              <p className="text-sm text-slate-500">No technologies assigned.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {competitor.technologies.map((t) => (
                  <span
                    key={t.technologyId}
                    className="rounded-lg bg-slate-100 px-3.5 py-1.5 text-xs font-mono font-medium text-slate-800"
                  >
                    {t.technology.name}
                    {t.technology.category && (
                      <span className="text-slate-400 ml-1.5">{t.technology.category}</span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Linked Research Notes */}
      <section className="bento-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold text-slate-900">
            Linked Research Notes ({competitor.researchNotes?.length ?? 0})
          </h2>
          <Link
            to={`/research?competitorId=${competitor.id}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-stone-900 hover:text-stone-800"
          >
            Open in Workspace <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {!competitor.researchNotes || competitor.researchNotes.length === 0 ? (
          <p className="text-sm text-slate-500">No research notes linked to this competitor yet.</p>
        ) : (
          <div className="space-y-2.5">
            {competitor.researchNotes.map((note) => (
              <div key={note.id} className="rounded-xl bg-slate-50/90 p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 text-sm">{note.title}</span>
                    <SampleDataBadge isSampleData={note.isSampleData} compact />
                  </div>
                  <span className="text-xs font-mono text-slate-400">
                    {new Date(note.researchDate).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{note.findings}</p>
                <a
                  href={note.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11.5px] text-stone-900 hover:underline"
                >
                  <ExternalLink className="w-3 h-3" /> {note.sourceUrl}
                </a>
              </div>
            ))}
          </div>
        )}
      </section>

      <CompetitorFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        categories={categories}
        editing={competitor}
        onSaved={() => loadData()}
      />
    </div>
  );
}
