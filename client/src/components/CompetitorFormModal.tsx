import { FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Globe, Loader2, Radar, Sparkles } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { CategoriesSummary, Competitor, LiveWebsiteAnalysis } from '../types';
import { Modal } from './Modal';

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (competitor: Competitor) => void;
  categories: CategoriesSummary;
  editing?: Competitor | null;
}

export function CompetitorFormModal({ open, onClose, onSaved, categories, editing }: Props) {
  const [name, setName] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [industryId, setIndustryId] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [pageTitle, setPageTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [lastExtractedAt, setLastExtractedAt] = useState<string | null>(null);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>([]);

  const [extracting, setExtracting] = useState(false);
  const [liveAnalysis, setLiveAnalysis] = useState<LiveWebsiteAnalysis | null>(null);
  const [extractMessage, setExtractMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    setExtractMessage(null);
    setLiveAnalysis(null);
    if (editing) {
      setName(editing.name);
      setWebsiteUrl(editing.websiteUrl);
      setIndustryId(editing.industryId);
      setLocation(editing.location);
      setDescription(editing.description);
      setPageTitle(editing.pageTitle || '');
      setMetaDescription(editing.metaDescription || '');
      setLastExtractedAt(editing.lastExtractedAt);
      setSelectedServiceIds(editing.services.map((s) => s.serviceCategoryId));
      setSelectedTechIds(editing.technologies.map((t) => t.technologyId));
    } else {
      setName('');
      setWebsiteUrl('');
      setIndustryId(categories.industries[0]?.id || '');
      setLocation('');
      setDescription('');
      setPageTitle('');
      setMetaDescription('');
      setLastExtractedAt(null);
      setSelectedServiceIds([]);
      setSelectedTechIds([]);
    }
  }, [open, editing, categories.industries]);

  const toggleItem = (id: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleAnalyzeWebsite = async () => {
    if (!websiteUrl.trim()) {
      setExtractMessage({ type: 'error', text: 'Enter a public http:// or https:// URL first.' });
      return;
    }
    setExtracting(true);
    setExtractMessage(null);
    setLiveAnalysis(null);
    try {
      const analysis = await api.analyzeWebsite(websiteUrl.trim());
      setLiveAnalysis(analysis);
      setPageTitle(analysis.pageTitle || '');
      setMetaDescription(analysis.metaDescription || '');
      setLastExtractedAt(analysis.analyzedAt);
      if (!name.trim() && analysis.aiIntelligence?.companyName) {
        setName(analysis.aiIntelligence.companyName);
      }
      if (!location.trim() && analysis.aiIntelligence?.suggestedLocation) {
        setLocation(analysis.aiIntelligence.suggestedLocation);
      }
      if (analysis.suggestedDescription) {
        setDescription(analysis.suggestedDescription);
      }
      if (analysis.detectedServices.length > 0) {
        setSelectedServiceIds((prev) =>
          Array.from(new Set([...prev, ...analysis.detectedServices.map((s) => s.id)]))
        );
      }
      if (analysis.detectedTechnologies.length > 0) {
        setSelectedTechIds((prev) =>
          Array.from(new Set([...prev, ...analysis.detectedTechnologies.map((t) => t.id)]))
        );
      }
      const ai = analysis.aiIntelligence;
      const engineLabel =
        ai && ai.providerUsed !== 'heuristic'
          ? `Live AI (${ai.providerUsed} · ${ai.modelUsed})`
          : 'HTML Heuristic Mode (add a free Gemini or Groq key via the top-bar AI Key button for full AI analysis)';
      setExtractMessage({
        type: 'success',
        text: `Analyzed ${analysis.finalUrl} via ${engineLabel}. Detected ${analysis.detectedServices.length} services and ${analysis.detectedTechnologies.length} technologies.`,
      });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to analyze website. You can still enter details and save manually.';
      setExtractMessage({ type: 'error', text: msg });
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    const payload = {
      name: name.trim(),
      websiteUrl: websiteUrl.trim(),
      industryId,
      location: location.trim(),
      description: description.trim(),
      pageTitle: pageTitle.trim() || null,
      metaDescription: metaDescription.trim() || null,
      lastExtractedAt,
      serviceIds: selectedServiceIds,
      technologyIds: selectedTechIds,
    };

    try {
      const saved = editing
        ? await api.updateCompetitor(editing.id, payload)
        : await api.createCompetitor(payload);
      onSaved(saved);
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save competitor.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit Competitor: ${editing.name}` : 'Add Real Competitor'}
      subtitle="Paste any real company URL to auto-extract metadata, detect services/tech, and analyze overlap with BASIXERA TECH."
      maxWidthClass="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Company Name *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Simform, Netguru, CONTUS Tech"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-stone-300"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Industry *
            </label>
            <select
              required
              value={industryId}
              onChange={(e) => setIndustryId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-stone-300"
            >
              <option value="" disabled>
                Select industry
              </option>
              {categories.industries.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Website URL + Live Analyzer */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Website URL *
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="url"
                required
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://www.simform.com/"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-stone-300"
              />
            </div>
            <button
              type="button"
              onClick={handleAnalyzeWebsite}
              disabled={extracting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 shrink-0"
            >
              {extracting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {extracting ? 'Analyzing...' : 'Analyze Live Website'}
            </button>
          </div>

          {extractMessage && (
            <div
              className={`mt-2 rounded-lg px-3 py-2 text-xs flex items-start gap-2 ${
                extractMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {extractMessage.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              )}
              <span>{extractMessage.text}</span>
            </div>
          )}

          {liveAnalysis && (
            <div className="mt-3 rounded-xl border border-[#7C5CFF]/25 bg-[#7C5CFF]/[0.05] p-4 text-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900">
                <span className="inline-flex items-center gap-1.5">
                  <Radar className="w-4 h-4 text-[#7C5CFF]" />
                  {liveAnalysis.aiIntelligence && liveAnalysis.aiIntelligence.providerUsed !== 'heuristic'
                    ? `Real-Time AI Brief (${liveAnalysis.aiIntelligence.modelUsed})`
                    : 'BASIXERA TECH Live Overlap Analysis'}
                </span>
                <span className="rounded-lg bg-[#7C5CFF] text-white px-2.5 py-0.5 font-mono">
                  {liveAnalysis.basixeraComparison.overlapScorePercent}% Core Overlap
                </span>
              </div>

              <p className="text-slate-700 leading-relaxed">
                {liveAnalysis.basixeraComparison.summary}
              </p>

              {liveAnalysis.aiIntelligence && liveAnalysis.aiIntelligence.providerUsed !== 'heuristic' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="rounded-lg bg-white/80 border border-slate-200 p-2.5">
                    <div className="text-[11px] font-semibold text-slate-900 mb-1">Target Audience</div>
                    <div className="text-slate-700">{liveAnalysis.aiIntelligence.targetAudience}</div>
                  </div>
                  <div className="rounded-lg bg-white/80 border border-slate-200 p-2.5">
                    <div className="text-[11px] font-semibold text-slate-900 mb-1">Pricing Signals</div>
                    <div className="text-slate-700">{liveAnalysis.aiIntelligence.pricingSignals}</div>
                  </div>
                  {liveAnalysis.aiIntelligence.strengths.length > 0 && (
                    <div className="rounded-lg bg-white/80 border border-slate-200 p-2.5">
                      <div className="text-[11px] font-semibold text-slate-900 mb-1">Observed Strengths</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                        {liveAnalysis.aiIntelligence.strengths.slice(0, 3).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {liveAnalysis.aiIntelligence.weaknessesOrGaps.length > 0 && (
                    <div className="rounded-lg bg-white/80 border border-slate-200 p-2.5">
                      <div className="text-[11px] font-semibold text-emerald-800 mb-1">Gaps BASIXERA Can Win</div>
                      <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                        {liveAnalysis.aiIntelligence.weaknessesOrGaps.slice(0, 3).map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="sm:col-span-2 rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-emerald-900">
                    <strong>Recommended BASIXERA Pitch:</strong>{' '}
                    {liveAnalysis.aiIntelligence.basixeraOpportunity}
                  </div>
                </div>
              )}

              {liveAnalysis.aiIntelligence?.fallbackReason && (
                <div className="text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  AI fallback notice: {liveAnalysis.aiIntelligence.fallbackReason}
                </div>
              )}

              {liveAnalysis.basixeraComparison.differentiationGaps.length > 0 && (
                <div className="text-emerald-800">
                  <strong>Missing Core Pillars:</strong>{' '}
                  {liveAnalysis.basixeraComparison.differentiationGaps.join(', ')}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Extracted metadata preview/edit fields */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Extracted Website Metadata (Editable)
          </div>
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Page Title</label>
              <input
                type="text"
                value={pageTitle}
                onChange={(e) => setPageTitle(e.target.value)}
                placeholder="Auto-populated from <title> or og:title"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Meta Description
              </label>
              <textarea
                rows={2}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="Auto-populated from <meta name='description'> or og:description"
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Location *</label>
            <input
              type="text"
              required
              minLength={2}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Chennai, India"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-stone-300"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Company Overview / Positioning *
          </label>
          <textarea
            required
            minLength={5}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Summarize core offerings, target market, and positioning..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-black focus:outline-none focus:ring-2 focus:ring-stone-300"
          />
        </div>

        {/* Services Multi-Select */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Assigned Service Categories ({selectedServiceIds.length} selected)
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.serviceCategories.map((svc) => {
              const active = selectedServiceIds.includes(svc.id);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => toggleItem(svc.id, selectedServiceIds, setSelectedServiceIds)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-black text-white border-black'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {svc.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Technologies Multi-Select */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Assigned Technologies ({selectedTechIds.length} selected)
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.technologies.map((tech) => {
              const active = selectedTechIds.includes(tech.id);
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() => toggleItem(tech.id, selectedTechIds, setSelectedTechIds)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {tech.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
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
            {editing ? 'Save Changes' : 'Save Real Competitor'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
