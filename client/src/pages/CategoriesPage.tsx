import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { CategoriesSummary } from '../types';
import { SampleDataBadge } from '../components/SampleDataBadge';
import { ErrorBanner } from '../components/EmptyState';

type TabKey = 'industries' | 'services' | 'technologies' | 'trends';

export function CategoriesPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('industries');
  const [summary, setSummary] = useState<CategoriesSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [secondary, setSecondary] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getCategoriesSummary();
      setSummary(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      if (activeTab === 'industries') {
        await api.createIndustry({ name: name.trim(), description: secondary.trim() || null });
      } else if (activeTab === 'services') {
        await api.createService({ name: name.trim(), description: secondary.trim() || null });
      } else if (activeTab === 'technologies') {
        await api.createTechnology({ name: name.trim(), category: secondary.trim() || null });
      } else {
        await api.createTrend({ name: name.trim(), description: secondary.trim() || null });
      }
      setName('');
      setSecondary('');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create taxonomy item.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string, itemName: string) => {
    if (!window.confirm(`Delete "${itemName}"?`)) return;
    setError(null);
    try {
      if (activeTab === 'industries') await api.deleteIndustry(id);
      else if (activeTab === 'services') await api.deleteService(id);
      else if (activeTab === 'technologies') await api.deleteTechnology(id);
      else await api.deleteTrend(id);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete item.');
    }
  };

  const tabs: Array<{ key: TabKey; label: string; count: number }> = [
    { key: 'industries', label: 'Industries', count: summary?.industries.length ?? 0 },
    { key: 'services', label: 'Service Categories', count: summary?.serviceCategories.length ?? 0 },
    { key: 'technologies', label: 'Technologies', count: summary?.technologies.length ?? 0 },
    { key: 'trends', label: 'Technology Trends', count: summary?.trendTags.length ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl sm:text-[40px] font-medium tracking-tight text-white leading-none">Categories &amp; Trends</h1>
        <p className="text-sm text-white/70 mt-2 font-light">
          Manage taxonomy tags and jump straight into filtered competitors, research notes, and opportunities.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setName('');
              setSecondary('');
              setError(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-lg px-2 py-0.5 text-xs ${
                activeTab === tab.key ? 'bg-slate-700 text-slate-100' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {/* Add Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl bento-surface p-4 shadow-subtle flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={
            activeTab === 'industries'
              ? 'New industry name...'
              : activeTab === 'services'
                ? 'New service category...'
                : activeTab === 'technologies'
                  ? 'New technology (e.g., Supabase)...'
                  : 'New trend tag (e.g., Agentic Commerce)...'
          }
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          value={secondary}
          onChange={(e) => setSecondary(e.target.value)}
          placeholder={
            activeTab === 'technologies'
              ? 'Category (e.g., Frontend, AI/ML, Cloud)'
              : 'Short description (optional)'
          }
          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg obsidian-pill px-4 py-2 text-sm font-medium disabled:opacity-60"
        >
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>

      {/* Cards Grid */}
      {loading || !summary ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeTab === 'industries' &&
            summary.industries.map((ind) => (
              <div
                key={ind.id}
                className="rounded-xl bento-surface p-5 shadow-subtle flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{ind.name}</h3>
                      <SampleDataBadge isSampleData={ind.isSampleData} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(ind.id, ind.name)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      title="Delete industry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {ind.description && (
                    <p className="text-xs text-slate-500 mt-1.5">{ind.description}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 text-xs">
                  <Link
                    to={`/competitors?industryId=${ind.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-200/70 px-2.5 py-1 font-medium text-stone-800 hover:bg-stone-300/70"
                  >
                    {ind._count?.competitors ?? 0} Competitors <ArrowRight className="w-3 h-3" />
                  </Link>
                  <Link
                    to={`/research?industryId=${ind.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200"
                  >
                    {ind._count?.researchNotes ?? 0} Notes
                  </Link>
                  <Link
                    to={`/opportunities?industryId=${ind.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                  >
                    {ind._count?.opportunities ?? 0} Opportunities
                  </Link>
                </div>
              </div>
            ))}

          {activeTab === 'services' &&
            summary.serviceCategories.map((svc) => (
              <div
                key={svc.id}
                className="rounded-xl bento-surface p-5 shadow-subtle flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{svc.name}</h3>
                      <SampleDataBadge isSampleData={svc.isSampleData} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(svc.id, svc.name)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {svc.description && (
                    <p className="text-xs text-slate-500 mt-1.5">{svc.description}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 text-xs">
                  <Link
                    to={`/competitors?serviceCategoryId=${svc.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-200/70 px-2.5 py-1 font-medium text-stone-800 hover:bg-stone-300/70"
                  >
                    {svc._count?.competitors ?? 0} Competitors <ArrowRight className="w-3 h-3" />
                  </Link>
                  <Link
                    to={`/research?serviceCategoryId=${svc.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200"
                  >
                    {svc._count?.researchNotes ?? 0} Notes
                  </Link>
                </div>
              </div>
            ))}

          {activeTab === 'technologies' &&
            summary.technologies.map((tech) => (
              <div
                key={tech.id}
                className="rounded-xl bento-surface p-5 shadow-subtle flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{tech.name}</h3>
                      <SampleDataBadge isSampleData={tech.isSampleData} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(tech.id, tech.name)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {tech.category && (
                    <span className="inline-block mt-1.5 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {tech.category}
                    </span>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-100 text-xs">
                  <Link
                    to={`/competitors?technologyId=${tech.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-200/70 px-2.5 py-1 font-medium text-stone-800 hover:bg-stone-300/70"
                  >
                    {tech._count?.competitors ?? 0} Competitors <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}

          {activeTab === 'trends' &&
            summary.trendTags.map((trend) => (
              <div
                key={trend.id}
                className="rounded-xl bento-surface p-5 shadow-subtle flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{trend.name}</h3>
                      <SampleDataBadge isSampleData={trend.isSampleData} compact />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(trend.id, trend.name)}
                      className="p-1 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {trend.description && (
                    <p className="text-xs text-slate-500 mt-1.5">{trend.description}</p>
                  )}
                </div>
                <div className="pt-3 border-t border-slate-100 text-xs">
                  <Link
                    to={`/research?trendTagId=${trend.id}`}
                    className="inline-flex items-center gap-1 rounded-md bg-stone-200/70 px-2.5 py-1 font-medium text-stone-800 hover:bg-stone-300/70"
                  >
                    {trend._count?.researchNotes ?? 0} Research Notes <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
