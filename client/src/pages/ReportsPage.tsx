import { useEffect, useState } from 'react';
import { Download, Eye, FileText, Loader2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { Competitor, Opportunity, ResearchNote } from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { ErrorBanner } from '../components/EmptyState';

interface ReportPreview {
  title: string;
  generatedAt: string;
  competitors: Competitor[];
  researchNotes: ResearchNote[];
  opportunities: Opportunity[];
  comparisonSummary?: {
    commonServices: string[];
    commonTechnologies: string[];
    unofferedCatalogServices: string[];
  } | null;
  containsSampleData: boolean;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ReportsPage() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [notes, setNotes] = useState<ResearchNote[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('BASIXERA TECH Competitive Intelligence Brief');
  const [selectedCompIds, setSelectedCompIds] = useState<string[]>([]);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);
  const [selectedOppIds, setSelectedOppIds] = useState<string[]>([]);
  const [includeComparison, setIncludeComparison] = useState(true);

  const [preview, setPreview] = useState<ReportPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

  useEffect(() => {
    Promise.all([
      api.listCompetitors({ limit: 100 }),
      api.listResearch({ limit: 100 }),
      api.listOpportunities({ limit: 100 }),
    ])
      .then(([cRes, nRes, oRes]) => {
        setCompetitors(cRes.data);
        setNotes(nRes.data);
        setOpportunities(oRes.data);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Failed to load records.'))
      .finally(() => setLoading(false));
  }, []);

  const toggle = (id: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const totalSelected =
    selectedCompIds.length + selectedNoteIds.length + selectedOppIds.length;

  const buildPayload = () => ({
    title: title.trim() || 'MarketLens Intelligence Report',
    competitorIds: selectedCompIds,
    researchNoteIds: selectedNoteIds,
    opportunityIds: selectedOppIds,
    includeComparison,
  });

  const handlePreview = async () => {
    if (totalSelected === 0) {
      setError('Select at least one competitor, research note, or opportunity first.');
      return;
    }
    setPreviewing(true);
    setError(null);
    try {
      const res = (await api.previewReport(buildPayload())) as unknown as ReportPreview;
      setPreview(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to generate preview.');
    } finally {
      setPreviewing(false);
    }
  };

  const handleExport = async (format: 'csv' | 'pdf') => {
    if (totalSelected === 0) {
      setError('Select at least one record before exporting.');
      return;
    }
    setExporting(format);
    setError(null);
    try {
      const blob = await api.downloadReportBlob(format, buildPayload());
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(blob, `marketlens-report-${stamp}.${format}`);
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
          <h1 className="text-3xl sm:text-[40px] font-medium tracking-tight text-white leading-none">Report Builder &amp; Export</h1>
          <p className="text-sm text-white/70 mt-2 font-light">
            Select exact PostgreSQL records to preview and export as RFC 4180 CSV or executive PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={totalSelected === 0 || previewing}
            onClick={handlePreview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            {previewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
            Generate Preview
          </button>
          <button
            type="button"
            disabled={totalSelected === 0 || exporting !== null}
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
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
            disabled={totalSelected === 0 || exporting !== null}
            onClick={() => handleExport('pdf')}
            className="inline-flex items-center gap-1.5 rounded-lg obsidian-pill px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            {exporting === 'pdf' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileText className="w-4 h-4" />
            )}
            Export PDF
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Report Configuration */}
      <div className="rounded-xl bento-surface p-5 shadow-subtle flex flex-col md:flex-row md:items-center gap-4">
        <div className="flex-1">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
            Report Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 md:mt-5 cursor-pointer">
          <input
            type="checkbox"
            checked={includeComparison}
            onChange={(e) => setIncludeComparison(e.target.checked)}
            className="rounded border-slate-300"
          />
          Include comparison summary (when 2 to 5 competitors are selected)
        </label>
      </div>

      {/* 3-Column Selector */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Competitors Picker */}
          <div className="rounded-xl bento-surface p-4 shadow-subtle flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-semibold text-sm text-slate-900">
                Competitors ({selectedCompIds.length}/{competitors.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSelectedCompIds(
                    selectedCompIds.length === competitors.length
                      ? []
                      : competitors.map((c) => c.id)
                  )
                }
                className="text-xs font-medium text-stone-900 hover:underline"
              >
                {selectedCompIds.length === competitors.length ? 'Clear' : 'Select All'}
              </button>
            </div>
            <div className="mt-2 max-h-64 overflow-y-auto divide-y divide-slate-100">
              {competitors.map((c) => (
                <label
                  key={c.id}
                  className="flex items-start gap-2.5 py-2 text-sm cursor-pointer hover:bg-slate-50 px-1 rounded"
                >
                  <input
                    type="checkbox"
                    checked={selectedCompIds.includes(c.id)}
                    onChange={() => toggle(c.id, selectedCompIds, setSelectedCompIds)}
                    className="mt-1 rounded border-slate-300"
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5 flex-wrap">
                      <span>{c.name}</span>
                      <SampleDataBadge isSampleData={c.isSampleData} compact />
                    </div>
                    <div className="text-xs text-slate-500">{c.industry.name}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Research Notes Picker */}
          <div className="rounded-xl bento-surface p-4 shadow-subtle flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-semibold text-sm text-slate-900">
                Research Notes ({selectedNoteIds.length}/{notes.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSelectedNoteIds(
                    selectedNoteIds.length === notes.length ? [] : notes.map((n) => n.id)
                  )
                }
                className="text-xs font-medium text-stone-900 hover:underline"
              >
                {selectedNoteIds.length === notes.length ? 'Clear' : 'Select All'}
              </button>
            </div>
            <div className="mt-2 max-h-64 overflow-y-auto divide-y divide-slate-100">
              {notes.map((n) => (
                <label
                  key={n.id}
                  className="flex items-start gap-2.5 py-2 text-sm cursor-pointer hover:bg-slate-50 px-1 rounded"
                >
                  <input
                    type="checkbox"
                    checked={selectedNoteIds.includes(n.id)}
                    onChange={() => toggle(n.id, selectedNoteIds, setSelectedNoteIds)}
                    className="mt-1 rounded border-slate-300"
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5 flex-wrap">
                      <span>{n.title}</span>
                      <SampleDataBadge isSampleData={n.isSampleData} compact />
                    </div>
                    <div className="text-xs text-slate-500">
                      {new Date(n.researchDate).toLocaleDateString()}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Opportunities Picker */}
          <div className="rounded-xl bento-surface p-4 shadow-subtle flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="font-semibold text-sm text-slate-900">
                Opportunities ({selectedOppIds.length}/{opportunities.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  setSelectedOppIds(
                    selectedOppIds.length === opportunities.length
                      ? []
                      : opportunities.map((o) => o.id)
                  )
                }
                className="text-xs font-medium text-stone-900 hover:underline"
              >
                {selectedOppIds.length === opportunities.length ? 'Clear' : 'Select All'}
              </button>
            </div>
            <div className="mt-2 max-h-64 overflow-y-auto divide-y divide-slate-100">
              {opportunities.map((o) => (
                <label
                  key={o.id}
                  className="flex items-start gap-2.5 py-2 text-sm cursor-pointer hover:bg-slate-50 px-1 rounded"
                >
                  <input
                    type="checkbox"
                    checked={selectedOppIds.includes(o.id)}
                    onChange={() => toggle(o.id, selectedOppIds, setSelectedOppIds)}
                    className="mt-1 rounded border-slate-300"
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 flex items-center gap-1.5 flex-wrap">
                      <span>{o.title}</span>
                      <SampleDataBadge isSampleData={o.isSampleData} compact />
                    </div>
                    <div className="text-xs text-slate-500">
                      {o.priority} • {o.status}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Structured Live Report Preview */}
      {preview && (
        <div className="rounded-xl bento-surface p-6 shadow-subtle space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-900">
                Live Report Preview
              </div>
              <h2 className="text-xl font-bold text-slate-900 mt-0.5">{preview.title}</h2>
              <p className="text-xs text-slate-500 mt-1">
                Generated {new Date(preview.generatedAt).toLocaleString()} •{' '}
                {preview.competitors.length} Competitors • {preview.researchNotes.length} Research Notes •{' '}
                {preview.opportunities.length} Opportunities
              </p>
            </div>
            {preview.containsSampleData && <SampleDataBadge isSampleData />}
          </div>

          {preview.comparisonSummary && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm space-y-1">
              <div className="font-semibold text-slate-900">Comparison Summary</div>
              <div className="text-slate-700">
                <strong>Common Services:</strong>{' '}
                {preview.comparisonSummary.commonServices.join(', ') || 'None shared by all'}
              </div>
              <div className="text-slate-700">
                <strong>Common Technologies:</strong>{' '}
                {preview.comparisonSummary.commonTechnologies.join(', ') || 'None shared by all'}
              </div>
              <div className="text-slate-700">
                <strong>Unoffered Catalog Services:</strong>{' '}
                {preview.comparisonSummary.unofferedCatalogServices.join(', ') || 'None'}
              </div>
            </div>
          )}

          {preview.competitors.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Selected Competitors ({preview.competitors.length})
              </h3>
              <div className="space-y-2">
                {preview.competitors.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="font-medium text-slate-900">
                      {c.name} <span className="text-xs text-slate-500">({c.industry.name})</span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{c.description}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.researchNotes.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Selected Research Notes ({preview.researchNotes.length})
              </h3>
              <div className="space-y-2">
                {preview.researchNotes.map((n) => (
                  <div key={n.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="font-medium text-slate-900">{n.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{n.findings}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {preview.opportunities.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Selected Opportunities ({preview.opportunities.length})
              </h3>
              <div className="space-y-2">
                {preview.opportunities.map((o) => (
                  <div key={o.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                    <div className="font-medium text-slate-900">
                      {o.title}{' '}
                      <span className="text-xs text-slate-500">
                        [{o.priority} / {o.status}]
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">{o.proposedService}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
