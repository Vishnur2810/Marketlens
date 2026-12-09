import { CompanyLogo } from '../components/CompanyLogo';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  FileDown,
  GitCompareArrows,
  MoreVertical,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api, ApiError } from '../api/client';
import { DashboardData } from '../types';
import { EmptyState, ErrorBanner } from '../components/EmptyState';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number
) {
  const startOuter = polarToCartesian(cx, cy, outerR, endAngle);
  const endOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const startInner = polarToCartesian(cx, cy, innerR, endAngle);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    `M ${startOuter.x.toFixed(2)} ${startOuter.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 0 ${endOuter.x.toFixed(2)} ${endOuter.y.toFixed(2)}`,
    `L ${endInner.x.toFixed(2)} ${endInner.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 1 ${startInner.x.toFixed(2)} ${startInner.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function MiniSparkline({ seed, positive = true }: { seed: number; positive?: boolean }) {
  const stroke = positive ? '#16A34A' : '#EA580C';
  const pts = [
    [2, 11 - ((seed * 3) % 5)],
    [10, 7 + ((seed * 2) % 4)],
    [18, 9 - (seed % 4)],
    [26, 4 + ((seed * 5) % 4)],
    [34, positive ? 3 : 10],
  ];
  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
  return (
    <svg className="w-9 h-3.5 shrink-0" viewBox="0 0 36 14" aria-hidden="true">
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [techFilter, setTechFilter] = useState<string>('All');
  const [breakdownView, setBreakdownView] = useState<'overview' | 'feed'>('overview');
  const [hoveredSector, setHoveredSector] = useState<number | null>(null);
  const [overviewTab, setOverviewTab] = useState<'flow' | 'steps' | 'mix'>('flow');
  const [activePointIdx, setActivePointIdx] = useState<number>(3);
  const [hoveredServiceIdx, setHoveredServiceIdx] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const techCategories = useMemo(() => {
    if (!data) return ['All'];
    const cats = Array.from(
      new Set(data.topTechnologies.map((t) => t.category || 'General'))
    );
    return ['All', ...cats.slice(0, 4)];
  }, [data]);

  const visibleTechs = useMemo(() => {
    if (!data) return [];
    if (techFilter === 'All') return data.topTechnologies.slice(0, 5);
    return data.topTechnologies
      .filter((t) => (t.category || 'General') === techFilter)
      .slice(0, 5);
  }, [data, techFilter]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 h-[330px] rounded-2xl bento-tile animate-pulse" />
          <div className="lg:col-span-8 h-[330px] rounded-2xl bento-tile animate-pulse" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 h-[340px] rounded-2xl bento-tile animate-pulse" />
          <div className="lg:col-span-4 h-[340px] rounded-2xl bento-tile animate-pulse" />
          <div className="lg:col-span-4 h-[340px] rounded-2xl bento-tile animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return <ErrorBanner message={error || 'Unable to load dashboard.'} onRetry={load} />;
  }

  const totalTracked = Math.max(data.kpis.totalCompetitors, 1);
  const liveShare = Math.round((data.kpis.realCompetitorsCount / totalTracked) * 100);
  const topService = data.topServices[0];
  const topServicePct = topService
    ? Math.round((topService.count / totalTracked) * 100)
    : 0;

  const sectors = data.industryDistribution.map((ind) => ({
    ...ind,
    pct: Math.round((ind.count / totalTracked) * 100),
  }));

  // Dynamic angular geometry for the sculpted 3D circle graph (matches reference 50934.jpg)
  const s0Share = sectors[0] ? Math.max(sectors[0].count / totalTracked, 0.16) : 0.4;
  const s1Share = sectors[1] ? Math.max(sectors[1].count / totalTracked, 0.16) : 0.4;
  const limeSweep = Math.min(Math.max(s1Share * 185, 58), 96);
  const limeStart = 282;
  const limeEnd = limeStart + limeSweep;

  const petal1Path = describeAnnularSector(100, 100, 32, 68, 185, 224);
  const petal2Path = describeAnnularSector(100, 100, 32, 72, 134, 177);
  const limePath = describeAnnularSector(100, 100, 28, 82, limeStart, limeEnd);

  // Smooth emerald area curve derived from live DB counts
  const trendValues = [
    Math.max(data.kpis.totalIndustries - 1, 1),
    data.kpis.totalIndustries,
    data.kpis.totalOpportunities,
    data.kpis.totalResearchNotes,
    data.kpis.totalCompetitors,
    data.topServices[1]?.count ?? data.kpis.totalResearchNotes,
    data.topServices[2]?.count ?? data.kpis.totalOpportunities,
    data.topServices[3]?.count ?? data.kpis.totalIndustries,
  ];
  const maxTrend = Math.max(...trendValues, 1);
  const trendLabels =
    data.topServices.length >= 2
      ? [
          ...data.topServices.slice(0, 5).map((s) => s.name.split(' ')[0]),
          'Notes',
          'Opps',
          'Firms',
        ].slice(0, trendValues.length)
      : trendValues.map((_, i) => `M${i + 1}`);

  const trendPoints = trendValues.map((v, i) => {
    const x = 24 + (i * 312) / Math.max(trendValues.length - 1, 1);
    const y = 92 - (v / maxTrend) * 56;
    return { x, y, v, label: trendLabels[i] || `P${i + 1}` };
  });

  // Smooth cubic curve path (image_c40afb.jpg style)
  const linePath = trendPoints
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      const prev = trendPoints[i - 1];
      const cx = ((prev.x + pt.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    })
    .join(' ');
  const areaPath = `${linePath} L ${trendPoints[trendPoints.length - 1].x.toFixed(1)} 104 L ${trendPoints[0].x.toFixed(1)} 104 Z`;

  // Stepped gradient area path (image_c40a79.jpg style)
  const stepData = (
    data.topServices.length > 0
      ? data.topServices.slice(0, 6).map((s) => ({
          label: s.name.split(' ')[0].slice(0, 6),
          value: s.count,
        }))
      : [
          { label: 'Web', value: 4 },
          { label: 'UI/UX', value: 4 },
          { label: 'Soft', value: 5 },
          { label: 'AI', value: 4 },
        ]
  );
  const maxStepVal = Math.max(...stepData.map((d) => d.value), 1);
  const stepWidth = 328 / Math.max(stepData.length, 1);
  const stepLinePath = stepData
    .map((d, i) => {
      const x1 = 16 + i * stepWidth;
      const x2 = x1 + stepWidth;
      const y = 92 - (d.value / maxStepVal) * 54;
      return `${i === 0 ? 'M' : 'L'} ${x1.toFixed(1)} ${y.toFixed(1)} L ${x2.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  const stepAreaPath = `${stepLinePath} L 344 104 L 16 104 Z`;
  const safeActiveIdx = Math.min(activePointIdx, Math.max(trendPoints.length - 1, 0));
  const activePt = trendPoints[safeActiveIdx] || trendPoints[0];

  // Coral bottom sparkline derived from topTechnologies adoption
  const coralVals =
    data.topTechnologies.length > 0
      ? data.topTechnologies.slice(0, 8).map((t) => t.count)
      : [1, 2, 3, 2, 4, 3];
  const maxCoral = Math.max(...coralVals, 1);
  const coralPoints = coralVals.map((v, i) => {
    const x = 12 + (i * 296) / Math.max(coralVals.length - 1, 1);
    const y = 52 - (v / maxCoral) * 34;
    return { x, y, v };
  });
  const coralLine = coralPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const kpiTiles = [
    {
      label: 'Tracked Companies',
      value: data.kpis.totalCompetitors,
      sub: `out of ${data.kpis.realCompetitorsCount} live DB`,
      delta: `+${liveShare}%`,
      positive: true,
      to: '/competitors',
    },
    {
      label: 'Research Notes',
      value: data.kpis.totalResearchNotes,
      sub: 'cited field logs',
      delta: 'Live DB',
      positive: true,
      to: '/research',
    },
    {
      label: 'Opportunities',
      value: data.kpis.totalOpportunities,
      sub: 'BASIXERA gaps',
      delta: 'Active',
      positive: false,
      to: '/opportunities',
    },
    {
      label: 'Industries',
      value: data.kpis.totalIndustries,
      sub: `${data.topServices.length} service pillars`,
      delta: `+${Math.round(s0Share * 100)}%`,
      positive: true,
      to: '/categories',
    },
  ];

  const highPriorityOpps = data.recentOpportunities.filter(
    (o) => o.priority === 'HIGH'
  ).length;

  return (
    <div className="space-y-4">
      {/* TOP BENTO ROW: Sculpted 3D Circle Graph (4 cols) + Clean Dashboard Overview (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Card 1: Sector Mix — Big 3D Circle Graph visible on open; scroll wheel inside block reveals breakdown */}
        <section
          className="lg:col-span-4 smoked-glass rounded-2xl p-5 h-[410px] flex flex-col bento-reveal overflow-hidden"
          style={{ animationDelay: '0ms' }}
        >
          <div className="sector-scroll-box flex-1 overflow-y-auto snap-y snap-mandatory pr-1">
            {/* View 1 (Initial): Header + Big Sculpted 3D Circle Graph ONLY */}
            <div className="min-h-full snap-start flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[20px] font-semibold tracking-tight text-white leading-tight">
                    Sector Mix
                  </h2>
                  <p className="text-xs text-white/60 mt-0.5">
                    Industries / Live / Coverage
                  </p>
                </div>
                <Link
                  to="/categories"
                  className="inline-flex items-center gap-1.5 rounded-lg smoked-pill px-2.5 py-1.5 text-xs font-medium text-white/85 shrink-0"
                >
                  <span className="w-4 h-4 rounded-md bg-[#F97316]/20 accent-orange inline-flex items-center justify-center">
                    <Calendar className="w-3 h-3" />
                  </span>
                  Live DB
                </Link>
              </div>

              <div className="flex-1 flex items-center justify-center py-2">
                <div className="relative w-[248px] h-[248px] shrink-0">
                  <svg
                    className="w-full h-full overflow-visible"
                    viewBox="0 0 200 200"
                    role="img"
                    aria-label={`Sector mix across ${data.kpis.totalCompetitors} tracked companies`}
                  >
                    <defs>
                      <radialGradient id="mlVioletBase" cx="35%" cy="30%" r="72%">
                        <stop offset="0%" stopColor="#B89CFF" />
                        <stop offset="48%" stopColor="#7C5CFF" />
                        <stop offset="100%" stopColor="#4F28DC" />
                      </radialGradient>
                      <linearGradient id="mlLimeWedge" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#B8F51B" />
                        <stop offset="100%" stopColor="#5BB808" />
                      </linearGradient>
                      <linearGradient id="mlMintPetal" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#E0FBF4" stopOpacity="0.96" />
                        <stop offset="55%" stopColor="#A7F3D0" stopOpacity="0.88" />
                        <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.82" />
                      </linearGradient>
                      <filter id="mlDiscShadow" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#5B3CF5" floodOpacity="0.26" />
                      </filter>
                      <filter id="mlInnerLift" x="-20%" y="-20%" width="140%" height="140%">
                        <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#1E1B4B" floodOpacity="0.18" />
                      </filter>
                    </defs>

                    <circle
                      cx="100"
                      cy="100"
                      r="90"
                      fill="rgba(255, 255, 255, 0.45)"
                      stroke="rgba(124, 92, 255, 0.18)"
                      strokeWidth="1"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="84"
                      fill="url(#mlVioletBase)"
                      filter="url(#mlDiscShadow)"
                    />
                    <ellipse
                      cx="88"
                      cy="60"
                      rx="50"
                      ry="24"
                      fill="rgba(255, 255, 255, 0.14)"
                      transform="rotate(-18 88 60)"
                    />

                    <path
                      d={limePath}
                      fill="url(#mlLimeWedge)"
                      stroke="rgba(255,255,255,0.55)"
                      strokeWidth={hoveredSector === 1 ? '2.2' : '1'}
                      className="cursor-pointer transition-opacity duration-200"
                      style={{ opacity: hoveredSector !== null && hoveredSector !== 1 ? 0.65 : 1 }}
                      onMouseEnter={() => setHoveredSector(1)}
                      onMouseLeave={() => setHoveredSector(null)}
                    />
                    <path
                      d={petal1Path}
                      fill="url(#mlMintPetal)"
                      stroke="rgba(255,255,255,0.85)"
                      strokeWidth={hoveredSector === 2 ? '2.2' : '1.2'}
                      filter="url(#mlInnerLift)"
                      className="cursor-pointer transition-opacity duration-200"
                      style={{ opacity: hoveredSector !== null && hoveredSector !== 2 ? 0.65 : 1 }}
                      onMouseEnter={() => setHoveredSector(2)}
                      onMouseLeave={() => setHoveredSector(null)}
                    />
                    <path
                      d={petal2Path}
                      fill="url(#mlMintPetal)"
                      stroke="rgba(255,255,255,0.85)"
                      strokeWidth={hoveredSector === 0 ? '2.2' : '1.2'}
                      filter="url(#mlInnerLift)"
                      className="cursor-pointer transition-opacity duration-200"
                      style={{ opacity: hoveredSector !== null && hoveredSector !== 0 ? 0.65 : 1 }}
                      onMouseEnter={() => setHoveredSector(0)}
                      onMouseLeave={() => setHoveredSector(null)}
                    />

                    <circle
                      cx="100"
                      cy="100"
                      r="30"
                      fill="#FFFFFF"
                      filter="url(#mlInnerLift)"
                    />
                    <text
                      x="100"
                      y="98"
                      textAnchor="middle"
                      fill="#111322"
                      className="font-display font-semibold"
                      fontSize="20"
                    >
                      {hoveredSector !== null && sectors[hoveredSector]
                        ? `${sectors[hoveredSector].pct}%`
                        : data.kpis.totalCompetitors}
                    </text>
                    <text
                      x="100"
                      y="112"
                      textAnchor="middle"
                      fill="#4f5675"
                      className="font-mono font-medium"
                      fontSize="8.5"
                      letterSpacing="0.06em"
                    >
                      {hoveredSector !== null && sectors[hoveredSector]
                        ? `${sectors[hoveredSector].count} FIRMS`
                        : 'LIVE'}
                    </text>
                  </svg>
                </div>
              </div>

              <div className="text-center text-[11px] font-medium text-white/55 tracking-wide">
                {hoveredSector !== null && sectors[hoveredSector]
                  ? `${sectors[hoveredSector].name} · ${sectors[hoveredSector].count} tracked`
                  : 'Scroll inside card for sector breakdown ↓'}
              </div>
            </div>

            {/* View 2 (Scroll down inside block): Uniform Sector Breakdown Graph & Callouts */}
            <div className="min-h-full snap-start flex flex-col justify-between pt-3 gap-3">
              <div>
                <h3 className="text-[16px] font-semibold tracking-tight text-white">
                  Sector Breakdown
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Live distribution across {data.kpis.totalCompetitors} tracked companies
                </p>
              </div>

              <div className="space-y-3 flex-1 flex flex-col justify-center">
                {sectors.map((sec, idx) => {
                  const barColor =
                    idx === 0 ? '#7C5CFF' : idx === 1 ? '#65A30D' : '#0EA5E9';
                  return (
                    <Link
                      key={sec.industryId}
                      to="/competitors"
                      onMouseEnter={() => setHoveredSector(idx)}
                      onMouseLeave={() => setHoveredSector(null)}
                      className="block rounded-xl bento-tile p-3 hover:border-[#7C5CFF]/45 transition-all space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: barColor }}
                          />
                          <span className="text-[13px] font-semibold text-white truncate">
                            {sec.name}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-white tabular-nums shrink-0">
                          {sec.pct}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full recessed-well overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(sec.pct, 10)}%`,
                            backgroundColor: barColor,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-white/60">
                        {sec.count} tracked {sec.count === 1 ? 'company' : 'companies'}
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="rounded-xl bento-tile px-3 py-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-white/65 truncate">
                  Lead: <strong className="text-white font-semibold">{sectors[0]?.name || 'None'}</strong>
                </span>
                <span className="font-mono font-semibold accent-green shrink-0">
                  {sectors[0]?.pct || 0}% share
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Card 2: MarketLens Dashboard Overview (matching top-right Dashboard in 50934.jpg) */}
        <section
          className="lg:col-span-8 smoked-glass rounded-2xl p-5 flex flex-col justify-between gap-4 bento-reveal"
          style={{ animationDelay: '60ms' }}
        >
          {/* Airy Header + Minimal Inline Action Strip */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight text-white leading-tight">
                Dashboard
              </h1>
              <p className="text-xs text-white/60 mt-0.5">
                Competitors / Services / Tech Stacks / BASIXERA TECH
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-white/75">
              <Link
                to="/compare"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-medium"
              >
                <GitCompareArrows className="w-3.5 h-3.5 accent-violet" />
                Compare
              </Link>
              <Link
                to="/reports"
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-medium"
              >
                <FileDown className="w-3.5 h-3.5 accent-violet" />
                Export
              </Link>
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors font-medium"
                aria-label="Refresh dashboard"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          </div>

          {/* Segmented Mode Switcher (Flow / Steps / Mix — inspired by image_c40a79.jpg) */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 rounded-xl recessed-well p-1" role="tablist" aria-label="Overview chart mode">
              {([
                { id: 'flow', label: 'Flow' },
                { id: 'steps', label: 'Steps' },
                { id: 'mix', label: 'Mix' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={overviewTab === tab.id}
                  onClick={() => setOverviewTab(tab.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-all duration-200 ${
                    overviewTab === tab.id
                      ? 'bg-[#7C5CFF] force-white shadow-subtle'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-2 rounded-lg bento-pill-float px-2.5 py-1 text-[11px] whitespace-nowrap">
              <span className="text-white/60">Peak:</span>
              <span className="font-medium text-white">
                {topService?.name.replace(' Development', '') || 'Software'}
              </span>
              <span className="font-mono font-semibold accent-green">
                {topService?.count || 0}/{data.kpis.totalCompetitors}
              </span>
            </div>
          </div>

          {/* Middle Visual Row: Interactive Flow / Stepped Area Chart + Sector Penetration Bars */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-7 relative">
              {overviewTab === 'flow' && (
                <>
                  {/* Interactive SVG Curve with Vertical Highlight Band & Floating Callout Pill (image_c40afb.jpg) */}
                  <svg className="w-full h-[132px] overflow-visible" viewBox="0 0 360 124">
                    <defs>
                      <linearGradient id="mlGreenArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22C55E" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#22C55E" stopOpacity="0.01" />
                      </linearGradient>
                      <linearGradient id="mlActiveCol" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7C5CFF" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#7C5CFF" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>
                    {[32, 60, 88].map((gy) => (
                      <line
                        key={gy}
                        x1="16"
                        y1={gy}
                        x2="344"
                        y2={gy}
                        className="svg-grid-line"
                        strokeDasharray="3 4"
                        strokeWidth="1"
                      />
                    ))}
                    {activePt && (
                      <rect
                        x={activePt.x - 14}
                        y={22}
                        width={28}
                        height={82}
                        rx={8}
                        fill="url(#mlActiveCol)"
                      />
                    )}
                    <path d={areaPath} fill="url(#mlGreenArea)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#16A34A"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {activePt && (
                      <g transform={`translate(${Math.min(Math.max(activePt.x, 48), 312)}, ${Math.max(activePt.y - 26, 2)})`}>
                        <rect x="-42" y="0" width="84" height="20" rx="7" className="svg-tooltip-bg" />
                        <text
                          x="0"
                          y="13.5"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          {activePt.label}: {activePt.v}
                        </text>
                      </g>
                    )}
                    {trendPoints.map((pt, i) => {
                      const isSel = i === safeActiveIdx;
                      return (
                        <g
                          key={i}
                          className="cursor-pointer"
                          onMouseEnter={() => setActivePointIdx(i)}
                          onClick={() => setActivePointIdx(i)}
                        >
                          <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isSel ? 5 : 2.8}
                            fill={isSel ? '#7C5CFF' : '#16A34A'}
                            stroke="#FFFFFF"
                            strokeWidth="1.8"
                          />
                          <text
                            x={pt.x}
                            y={119}
                            textAnchor="middle"
                            fontSize="8.5"
                            className={isSel ? 'svg-value font-semibold' : 'svg-label'}
                          >
                            {pt.label.slice(0, 5)}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </>
              )}

              {overviewTab === 'steps' && (
                /* Stepped Gradient Area Chart (inspired by image_c40a79.jpg) */
                <svg className="w-full h-[132px] overflow-visible" viewBox="0 0 360 124">
                  <defs>
                    <linearGradient id="mlStepGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  <path d={stepAreaPath} fill="url(#mlStepGrad)" />
                  <path
                    d={stepLinePath}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.2"
                    strokeLinejoin="miter"
                  />
                  {stepData.map((d, i) => {
                    const cx = 16 + i * stepWidth + stepWidth / 2;
                    const y = 92 - (d.value / maxStepVal) * 54;
                    return (
                      <g key={d.label + i}>
                        <text
                          x={cx}
                          y={y - 7}
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                          className="svg-value"
                        >
                          {d.value}
                        </text>
                        <text
                          x={cx}
                          y={119}
                          textAnchor="middle"
                          fontSize="8.5"
                          className="svg-label"
                        >
                          {d.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {overviewTab === 'mix' && (
                /* Compact 2x2 Recessed Coverage Grid (inspired by image_c40a79.jpg) */
                <div className="grid grid-cols-2 gap-2.5 py-1">
                  <div className="rounded-xl bento-tile p-3">
                    <div className="text-[11px] text-white/60">Live Verified</div>
                    <div className="font-display text-xl font-semibold text-white mt-0.5 tabular-nums">
                      {data.kpis.realCompetitorsCount} firms
                    </div>
                  </div>
                  <div className="rounded-xl bento-tile p-3">
                    <div className="text-[11px] text-white/60">Top Pillar</div>
                    <div className="font-display text-xl font-semibold accent-green mt-0.5 tabular-nums">
                      {topServicePct}%
                    </div>
                  </div>
                  <div className="rounded-xl bento-tile p-3">
                    <div className="text-[11px] text-white/60">Cited Evidence</div>
                    <div className="font-display text-xl font-semibold text-white mt-0.5 tabular-nums">
                      {data.kpis.totalResearchNotes} logs
                    </div>
                  </div>
                  <div className="rounded-xl bento-tile p-3">
                    <div className="text-[11px] text-white/60">Open Gaps</div>
                    <div className="font-display text-xl font-semibold accent-orange mt-0.5 tabular-nums">
                      {data.kpis.totalOpportunities} ideas
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Minimal Hub Indicators + Ultra-Thin Violet Share Bars */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-white/60">
                <span className="font-medium">Sector Distribution</span>
                <span className="font-mono text-[11px]">Share</span>
              </div>
              {sectors.map((sec) => (
                <div key={sec.industryId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white/90 truncate">{sec.name}</span>
                    <span className="font-mono text-xs font-semibold text-white tabular-nums">
                      {sec.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-[3px] recessed-well overflow-hidden">
                    <div
                      className="h-full rounded-[3px] bg-gradient-to-r from-[#7C3AED] to-[#A78BFA]"
                      style={{ width: `${Math.max(sec.pct, 10)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Tracked Companies Logo Strip */}
          {data.trackedCompetitors && data.trackedCompetitors.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-[11px] font-medium text-white/55 mr-0.5">Tracked:</span>
              {data.trackedCompetitors.map((comp) => (
                <Link
                  key={comp.id}
                  to={`/competitors/${comp.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bento-tile px-2 py-1 text-[11.5px] font-medium text-white/90 hover:border-[#7C5CFF]/45 transition-all"
                  title={`${comp.name}${comp.industry?.name ? ` · ${comp.industry.name}` : ''}`}
                >
                  <CompanyLogo name={comp.name} websiteUrl={comp.websiteUrl} size="xs" />
                  <span className="max-w-[110px] truncate">{comp.name}</span>
                </Link>
              ))}
            </div>
          )}

          {/* 4 Airy Floating KPI Cards (matching Total Net Volume / New Customers / etc.) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            {kpiTiles.map((kpi) => (
              <Link
                key={kpi.label}
                to={kpi.to}
                className="group rounded-xl bento-tile p-3.5 hover:border-[#7C5CFF]/40 transition-all flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-white/80">
                  <span className="truncate">{kpi.label}</span>
                  <MoreVertical className="w-3.5 h-3.5 text-white/40 shrink-0" />
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-display text-2xl font-semibold text-white tabular-nums leading-none">
                      {kpi.value}
                    </div>
                    <div className="text-[11px] text-white/55 mt-1 truncate">{kpi.sub}</div>
                  </div>
                  <span
                    className={`text-xs font-mono font-semibold shrink-0 ${
                      kpi.positive ? 'accent-green' : 'accent-orange'
                    }`}
                  >
                    {kpi.delta}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* BOTTOM BENTO ROW: 3 Equal 4-Column Cards (matching Expenses, Sales Trend, Revenue Breakdown) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Card 3: Service Pillars (matching Expenses card in 50934.jpg) */}
        <section
          className="lg:col-span-4 smoked-glass rounded-2xl p-5 flex flex-col justify-between gap-3.5 bento-reveal"
          style={{ animationDelay: '120ms' }}
        >
          <div className="space-y-3">
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight text-white leading-tight">
                Service Pillars
              </h2>
              <p className="text-xs text-white/60 mt-0.5">
                Core capabilities tracked across competitors
              </p>
            </div>

            {/* Warm Apricot Banner Strip (matching ↗ 22.41% strip in 50934.jpg) */}
            <div className="rounded-xl bg-[#F97316]/10 border border-[#F97316]/15 py-2.5 px-4 flex items-center justify-center gap-1.5 text-sm font-mono font-semibold accent-orange">
              <TrendingUp className="w-4 h-4" />
              {topServicePct}% Top Pillar Coverage
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-display text-2xl font-semibold text-white tabular-nums leading-none">
                  {data.topServices.length} Pillars
                </div>
                <div className="text-[11px] text-white/60 mt-1">
                  Lead: {topService?.name.replace(' Development', '') || 'None'}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg smoked-pill px-2.5 py-1.5 text-xs font-medium text-white/80">
                <Calendar className="w-3.5 h-3.5 accent-orange" />
                Live DB
              </span>
            </div>
          </div>

          {/* Dual-Layer Capsule Bars with Floating % Badges (Statistic Overview format from image_c40afb.jpg) */}
          {data.topServices.length === 0 ? (
            <EmptyState
              title="No service assignments"
              description="Assign service categories to competitors to populate this chart."
            />
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-5 gap-2.5 items-end h-[146px] pt-4">
                {data.topServices.slice(0, 5).map((svc, idx) => {
                  const pct = Math.max(Math.round((svc.count / Math.max(data.kpis.totalCompetitors, 1)) * 100), 18);
                  const isViolet = idx === 0 || idx === 2 || hoveredServiceIdx === idx;
                  const shortName = svc.name
                    .replace(' Development', '')
                    .replace(' Solutions', '')
                    .replace(' Design', '')
                    .replace(' Infrastructure', '')
                    .split(' ')[0];
                  return (
                    <div
                      key={svc.serviceCategoryId}
                      onMouseEnter={() => setHoveredServiceIdx(idx)}
                      onMouseLeave={() => setHoveredServiceIdx(null)}
                      className="flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer group"
                    >
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums transition-all ${
                          hoveredServiceIdx === idx
                            ? 'bg-[#111322] force-white -translate-y-0.5'
                            : 'bento-tile text-white/80'
                        }`}
                      >
                        {pct}%
                      </span>
                      <div className="w-9 h-[92px] rounded-xl recessed-well p-1 flex items-end justify-center overflow-hidden">
                        <div
                          className={`w-full rounded-lg transition-all duration-300 ${
                            isViolet
                              ? 'bg-gradient-to-b from-[#9B7BFF] to-[#6D4AFF] shadow-subtle'
                              : 'bento-bar-frost'
                          }`}
                          style={{ height: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] font-medium text-white/70 truncate w-full text-center">
                        {shortName}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-center gap-4 text-[11px] text-white/60">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#7C5CFF]" />
                  Active Pillar
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-white/40 border border-white/30" />
                  Coverage Share
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Card 4: Stack Adoption (matching Sales Trend card in 50934.jpg) */}
        <section
          className="lg:col-span-4 smoked-glass rounded-2xl p-5 flex flex-col justify-between gap-3 bento-reveal"
          style={{ animationDelay: '180ms' }}
        >
          <div className="space-y-3">
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight text-white leading-tight">
                Stack Adoption
              </h2>
              <p className="text-xs text-white/60 mt-0.5">
                Frameworks &amp; cloud platforms detected
              </p>
            </div>

            <div>
              <div className="font-display text-3xl font-semibold text-white tabular-nums leading-none">
                {data.topTechnologies.length} Stacks
              </div>
              <div className="text-[11px] text-white/60 mt-1">
                Verified across {data.kpis.totalCompetitors} tracked companies
              </div>
            </div>

            {/* Category Filter Row */}
            <div className="flex flex-wrap gap-1.5">
              {techCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setTechFilter(cat)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    techFilter === cat
                      ? 'obsidian-pill'
                      : 'text-white/70 hover:text-white hover:bg-white/40 dark:hover:bg-white/10'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {visibleTechs.length === 0 ? (
            <EmptyState
              title="No technologies tracked"
              description="Assign technologies to competitors to populate stack trends."
            />
          ) : (
            <div className="space-y-1.5 flex-1">
              {visibleTechs.map((tech, idx) => {
                const share = Math.round((tech.count / totalTracked) * 100);
                return (
                  <div
                    key={tech.technologyId}
                    className="rounded-xl bento-tile px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-medium text-white truncate">{tech.name}</span>
                      <MiniSparkline seed={idx + tech.count} positive={share >= 60} />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-white tabular-nums">
                        {tech.count}/{data.kpis.totalCompetitors}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                          share >= 60
                            ? 'bg-[#16A34A]/12 accent-green'
                            : 'bg-[#F97316]/12 accent-orange'
                        }`}
                      >
                        {share}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Card 5: Intel Breakdown (matching Revenue Breakdown card in 50934.jpg) */}
        <section
          className="lg:col-span-4 smoked-glass rounded-2xl p-5 flex flex-col justify-between gap-3.5 bento-reveal"
          style={{ animationDelay: '240ms' }}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[20px] font-semibold tracking-tight text-white leading-tight">
                  Intel Breakdown
                </h2>
                <p className="text-xs text-white/60 mt-0.5">
                  Live signals &amp; opportunity pipeline
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBreakdownView((v) => (v === 'overview' ? 'feed' : 'overview'))
                }
                className="rounded-lg smoked-pill px-2.5 py-1 text-xs font-medium accent-violet"
              >
                {breakdownView === 'overview' ? 'Feed' : 'Chart'}
              </button>
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold text-white tabular-nums leading-none">
                  {data.kpis.totalResearchNotes + data.kpis.totalOpportunities} Signals
                </span>
                <span className="rounded bg-[#16A34A]/15 accent-green px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                  Live
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] text-white/60">
                <Calendar className="w-3 h-3 accent-orange" /> PostgreSQL
              </span>
            </div>

            {/* 3-Color Slim Progress Ribbon */}
            <div className="h-1.5 w-full rounded-[3px] overflow-hidden flex gap-1">
              <span className="flex-[4] rounded-[3px] bg-[#29B6F6]" />
              <span className="flex-[4] rounded-[3px] bg-[#7C5CFF]" />
              <span className="flex-[3] rounded-[3px] bg-[#F97316]" />
            </div>

            {/* 3 Signature Vibrant Gradient Mini-Cards (Cyan / Violet / Coral) */}
            <div className="grid grid-cols-3 gap-2">
              <Link
                to="/competitors"
                className="rounded-xl bg-gradient-to-br from-[#0EA5E9] to-[#0369A1] p-2.5 force-white shadow-subtle hover:brightness-105 transition-all"
              >
                <div className="text-[11px] opacity-90">Live Firms</div>
                <div className="font-display text-xl font-semibold tabular-nums mt-1 leading-none">
                  {data.kpis.realCompetitorsCount}
                </div>
                <div className="text-[10.5px] font-mono opacity-85 mt-1.5">{liveShare}% DB</div>
              </Link>
              <Link
                to="/research"
                className="rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] p-2.5 force-white shadow-subtle hover:brightness-105 transition-all"
              >
                <div className="text-[11px] opacity-90">Notes</div>
                <div className="font-display text-xl font-semibold tabular-nums mt-1 leading-none">
                  {data.kpis.totalResearchNotes}
                </div>
                <div className="text-[10.5px] font-mono opacity-85 mt-1.5">Cited</div>
              </Link>
              <Link
                to="/opportunities"
                className="rounded-xl bg-gradient-to-br from-[#FB923C] to-[#EA580C] p-2.5 force-white shadow-subtle hover:brightness-105 transition-all"
              >
                <div className="text-[11px] opacity-90">High Opp</div>
                <div className="font-display text-xl font-semibold tabular-nums mt-1 leading-none">
                  {highPriorityOpps || data.kpis.totalOpportunities}
                </div>
                <div className="text-[10.5px] font-mono opacity-85 mt-1.5">Priority</div>
              </Link>
            </div>
          </div>

          {breakdownView === 'overview' ? (
            <div className="space-y-2.5">
              {/* 2 Crisp Summary Pills (matching ASSET RECEIVED / ASSET OUTCOME in 50934.jpg) */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bento-tile px-3 py-2 text-center">
                  <div className="text-[10.5px] uppercase tracking-wider text-white/55">
                    Research Logs
                  </div>
                  <div className="font-display text-base font-semibold text-white tabular-nums mt-0.5">
                    {data.kpis.totalResearchNotes}{' '}
                    <span className="text-[11px] font-mono accent-green">cited</span>
                  </div>
                </div>
                <div className="rounded-xl bento-tile px-3 py-2 text-center">
                  <div className="text-[10.5px] uppercase tracking-wider text-white/55">
                    Gap Ideas
                  </div>
                  <div className="font-display text-base font-semibold text-white tabular-nums mt-0.5">
                    {data.kpis.totalOpportunities}{' '}
                    <span className="text-[11px] font-mono accent-orange">active</span>
                  </div>
                </div>
              </div>

              {/* Coral Signal Line Chart */}
              <svg className="w-full h-[60px]" viewBox="0 0 320 60">
                <path
                  d={coralLine}
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {coralPoints.map((pt, i) =>
                  i === 2 || i === coralPoints.length - 2 ? (
                    <circle
                      key={i}
                      cx={pt.x}
                      cy={pt.y}
                      r="3"
                      fill="#7C5CFF"
                      stroke="#FFFFFF"
                      strokeWidth="1.4"
                    />
                  ) : null
                )}
              </svg>
            </div>
          ) : (
            <div className="divide-y divide-white/12 flex-1">
              {data.recentResearch.slice(0, 3).map((note) => (
                <div key={note.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-white truncate flex items-center gap-1">
                      <Sparkles className="w-3 h-3 accent-violet shrink-0" />
                      {note.title}
                    </span>
                  </div>
                  <div className="text-[11px] text-white/55 mt-0.5 truncate">
                    {note.competitor?.name || 'Market'} ·{' '}
                    {new Date(note.researchDate).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
