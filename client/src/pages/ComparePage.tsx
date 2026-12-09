import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Download, ExternalLink, FileText, Loader2, Minus, Sparkles } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { ComparisonResponse, Competitor } from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { CompanyLogo } from '../components/CompanyLogo';
import { EmptyState, ErrorBanner } from '../components/EmptyState';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedIds = useMemo(() => {
    const raw = searchParams.get('ids') || '';
    return Array.from(new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))).slice(0, 5);
  }, [searchParams]);

  const [allCompetitors, setAllCompetitors] = useState<Competitor[]>([]);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listCompetitors({ limit: 100, sortBy: 'name', sortOrder: 'asc' })
      .then((res) => setAllCompetitors(res.data))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load competitors.'))
      .finally(() => setLoadingList(false));
  }, []);

  useEffect(() => {
    if (selectedIds.length < 2) {
      setComparison(null);
      return;
    }
    setLoadingCompare(true);
    setError(null);
    api
      .compareCompetitors(selectedIds)
      .then(setComparison)
      .catch((err) => {
        setComparison(null);
        setError(err instanceof ApiError ? err.message : 'Failed to compute comparison.');
      })
      .finally(() => setLoadingCompare(false));
  }, [selectedIds]);

  const toggleCompetitor = (id: string) => {
    let next: string[];
    if (selectedIds.includes(id)) {
      next = selectedIds.filter((x) => x !== id);
    } else {
      if (selectedIds.length >= 5) return;
      next = [...selectedIds, id];
    }
    if (next.length > 0) setSearchParams({ ids: next.join(',') });
    else setSearchParams({});
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (selectedIds.length < 2) return;
    setExporting(format);
    setError(null);
    try {
      const blob = await api.downloadReportBlob(format, {
        title: `Competitor Comparison (${comparison?.competitors.map((c) => c.name).join(' vs ') || ''})`,
        competitorIds: selectedIds,
        researchNoteIds: [],
        opportunityIds: [],
        includeComparison: true,
      });
      const stamp = new Date().toISOString().slice(0, 10);
      triggerDownload(blob, `marketlens-comparison-${stamp}.${format}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to export ${format.toUpperCase()}.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-[40px] font-medium tracking-tight text-white leading-none">Service &amp; Technology Comparison</h1>
          <p className="text-sm text-white/70 mt-2 font-light">
            Select 2 to 5 competitors to compare offerings, tech stacks, and market gaps side-by-side.
          </p>
        </div>

        {comparison && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport('csv')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {exporting === 'csv' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Export CSV
            </button>
            <button
              type="button"
              disabled={exporting !== null}
              onClick={() => handleExport('pdf')}
              className="inline-flex items-center gap-1.5 rounded-lg obsidian-pill px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              {exporting === 'pdf' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4" />
              )}
              Export PDF
            </button>
          </div>
        )}
      </div>

      {/* Competitor Selector */}
      <div className="rounded-xl bento-surface p-4 shadow-subtle space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-900">
            Select Competitors ({selectedIds.length} / 5 selected)
          </span>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="text-xs font-medium text-stone-900 hover:underline"
            >
              Clear selection
            </button>
          )}
        </div>

        {loadingList ? (
          <div className="h-12 bg-slate-100 rounded-lg animate-pulse" />
        ) : (
          <div className="flex flex-wrap gap-2">
            {allCompetitors.map((comp) => {
              const selected = selectedIds.includes(comp.id);
              const disabled = !selected && selectedIds.length >= 5;
              return (
                <button
                  key={comp.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleCompetitor(comp.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                    selected
                      ? 'bg-black text-white border-black shadow-subtle'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5" />}
                  <CompanyLogo name={comp.name} websiteUrl={comp.websiteUrl} size="xs" />
                  <span>{comp.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} />}

      {selectedIds.length < 2 ? (
        <EmptyState
          title="Select at least 2 competitors"
          description="Pick 2 to 5 competitors above to generate a live side-by-side matrix of services, technologies, and service gaps."
        />
      ) : loadingCompare || !comparison ? (
        <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : (
        <div className="space-y-6">
          {/* Live Comparison Summary */}
          <div className="rounded-xl border border-stone-300/80 bg-stone-100/75 p-5 space-y-4">
            <div className="flex items-center gap-2 text-stone-900 font-semibold">
              <Sparkles className="w-4 h-4 text-stone-900" />
              Live Comparison Summary
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="rounded-lg bg-white border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Shared Services (All {comparison.competitors.length})
                </div>
                {comparison.summary.commonServices.length === 0 ? (
                  <p className="text-xs text-slate-500">No single service offered by all selected competitors.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {comparison.summary.commonServices.map((s) => (
                      <span key={s} className="rounded-md bg-emerald-50 text-emerald-700 px-2 py-0.5 text-xs font-medium">
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg bg-white border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Shared Technologies (All {comparison.competitors.length})
                </div>
                {comparison.summary.commonTechnologies.length === 0 ? (
                  <p className="text-xs text-slate-500">No single technology shared by all selected competitors.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {comparison.summary.commonTechnologies.map((t) => (
                      <span key={t} className="rounded-md bg-stone-200/80 text-stone-900 px-2 py-0.5 text-xs font-medium">
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg bg-white border border-slate-200 p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Market Gaps (Unoffered Catalog Services)
                </div>
                {comparison.summary.unofferedCatalogServices.length === 0 ? (
                  <p className="text-xs text-slate-500">All tracked service categories are covered by this group.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {comparison.summary.unofferedCatalogServices.map((g) => (
                      <span key={g} className="rounded-md bg-amber-50 text-amber-800 px-2 py-0.5 text-xs font-medium">
                        {g}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Comparison Matrix Table */}
          <div className="rounded-xl bento-surface shadow-subtle overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="py-3.5 px-4 font-semibold text-slate-600 w-52">Dimension</th>
                  {comparison.competitors.map((comp) => (
                    <th key={comp.id} className="py-3.5 px-4 min-w-[180px] align-top">
                      <div className="flex flex-col gap-1.5">
                        <Link
                          to={`/competitors/${comp.id}`}
                          className="inline-flex items-center gap-2 font-semibold text-slate-900 hover:text-stone-900"
                        >
                          <CompanyLogo name={comp.name} websiteUrl={comp.websiteUrl} size="sm" />
                          <span>{comp.name}</span>
                        </Link>
                        <SampleDataBadge isSampleData={comp.isSampleData} compact />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-700 bg-slate-50/50">Industry</td>
                  {comparison.competitors.map((c) => (
                    <td key={c.id} className="py-3 px-4 text-slate-700">{c.industry.name}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-700 bg-slate-50/50">Location</td>
                  {comparison.competitors.map((c) => (
                    <td key={c.id} className="py-3 px-4 text-slate-700">{c.location}</td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-700 bg-slate-50/50">Website</td>
                  {comparison.competitors.map((c) => (
                    <td key={c.id} className="py-3 px-4">
                      <a
                        href={c.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-stone-900 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        {c.websiteUrl.replace(/^https?:\/\//, '')}
                      </a>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-700 bg-slate-50/50">
                    Linked Research Notes
                  </td>
                  {comparison.competitors.map((c) => (
                    <td key={c.id} className="py-3 px-4 font-semibold text-slate-900">
                      {c._count.researchNotes}
                    </td>
                  ))}
                </tr>

                {/* Services Section Header */}
                <tr className="bg-slate-100/80">
                  <td
                    colSpan={comparison.competitors.length + 1}
                    className="py-2 px-4 text-xs font-bold uppercase tracking-wider text-slate-600"
                  >
                    Service Offerings ({comparison.allServices.length})
                  </td>
                </tr>
                {comparison.allServices.map((svc) => (
                  <tr key={svc.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-800 bg-slate-50/50">
                      <div className="flex items-center justify-between gap-2">
                        <span>{svc.name}</span>
                        {svc.sharedByAll ? (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                            SHARED
                          </span>
                        ) : svc.count === 1 ? (
                          <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[10px] font-semibold text-purple-800">
                            UNIQUE
                          </span>
                        ) : null}
                      </div>
                    </td>
                    {comparison.competitors.map((c) => {
                      const has = svc.competitorIds.includes(c.id);
                      return (
                        <td key={c.id} className="py-2.5 px-4">
                          {has ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium text-xs">
                              <Check className="w-4 h-4" /> Offered
                            </span>
                          ) : (
                            <Minus className="w-4 h-4 text-slate-300" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}

                {/* Technologies Section Header */}
                <tr className="bg-slate-100/80">
                  <td
                    colSpan={comparison.competitors.length + 1}
                    className="py-2 px-4 text-xs font-bold uppercase tracking-wider text-slate-600"
                  >
                    Technology Stack ({comparison.allTechnologies.length})
                  </td>
                </tr>
                {comparison.allTechnologies.map((tech) => (
                  <tr key={tech.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-800 bg-slate-50/50">
                      <div className="flex items-center justify-between gap-2">
                        <span>{tech.name}</span>
                        {tech.sharedByAll ? (
                          <span className="rounded bg-black px-2 py-0.5 text-[10px] font-semibold text-white">
                            COMMON
                          </span>
                        ) : tech.count === 1 ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            UNIQUE
                          </span>
                        ) : null}
                      </div>
                    </td>
                    {comparison.competitors.map((c) => {
                      const has = tech.competitorIds.includes(c.id);
                      return (
                        <td key={c.id} className="py-2.5 px-4">
                          {has ? (
                            <span className="inline-flex items-center gap-1 text-stone-800 font-medium text-xs">
                              <Check className="w-4 h-4" /> Uses
                            </span>
                          ) : (
                            <Minus className="w-4 h-4 text-slate-300" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
