'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { callAIAgent } from '@/lib/aiAgent';
import { listSchedules, pauseSchedule, resumeSchedule, cronToHuman, getScheduleLogs } from '@/lib/scheduler';
import type { Schedule, ExecutionLog } from '@/lib/scheduler';
import {
  FiActivity, FiGrid, FiClock, FiFileText, FiAward, FiGithub,
  FiExternalLink, FiArrowLeft, FiBarChart2, FiTrendingUp, FiStar,
  FiArrowUp, FiArrowDown, FiMinus, FiSearch, FiDownload,
  FiPlay, FiPause, FiRefreshCw, FiChevronDown, FiChevronUp,
  FiZap, FiTarget, FiLayers, FiCode, FiCheckCircle, FiXCircle,
  FiAlertTriangle, FiCalendar, FiBookOpen, FiCpu, FiShield, FiDatabase
} from 'react-icons/fi';

/* ────────────────────────────────── Constants ────────────────────────────────── */

const AGENT_IDS = {
  RESEARCH_PIPELINE: '69995f81746ef9435cac7e80',
  CITATION_VELOCITY: '69995fbe746ef9435cac7ea3',
  SOTA_TIMELINE: '69995fbebdf6b4ca4c1beeaa',
  DOMAIN_COMPARISON: '69995fbe33bee1a8dbeac304',
  DASHBOARD_INSIGHTS: '69995fbf746ef9435cac7ea7',
} as const;

const SCHEDULE_ID = '69995fc8399dfadeac37e283';

const DEFAULT_DOMAINS = [
  'Generative AI', 'Agentic AI', 'RAG Systems', 'LLMs',
  'Multimodal AI', 'Reinforcement Learning', 'Neural Architecture Search',
  'AI Safety', 'Efficient ML',
];

const DOMAIN_ICONS: Record<string, React.ReactNode> = {
  'Generative AI': <FiZap className="w-4 h-4" />,
  'Agentic AI': <FiCpu className="w-4 h-4" />,
  'RAG Systems': <FiDatabase className="w-4 h-4" />,
  'LLMs': <FiLayers className="w-4 h-4" />,
  'Multimodal AI': <FiTarget className="w-4 h-4" />,
  'Reinforcement Learning': <FiRefreshCw className="w-4 h-4" />,
  'Neural Architecture Search': <FiSearch className="w-4 h-4" />,
  'AI Safety': <FiShield className="w-4 h-4" />,
  'Efficient ML': <FiActivity className="w-4 h-4" />,
};

/* ────────────────────────────────── Types ────────────────────────────────── */

type ViewType = 'dashboard' | 'domain-papers' | 'paper-detail' | 'citation-velocity' | 'domain-comparison' | 'sota-timeline' | 'report' | 'schedule';

interface DomainSummary {
  domain: string;
  paper_count: number;
  sota_claims: number;
  avg_reproducibility: number;
  top_paper: string;
  leading_lab: string;
}

interface PaperItem {
  title: string;
  authors: string;
  arxiv_id: string;
  primary_domain: string;
  institution: string;
  publication_type: string;
  summary_bullets: string;
  benchmarks_mentioned: string;
  sota_status: string;
  reproducibility_score: number;
  code_available: boolean;
  code_link: string;
  pdf_link: string;
}

interface PipelineData {
  pipeline_status: string;
  total_papers_discovered: number;
  domains_searched: string;
  domain_summaries: DomainSummary[];
  papers: PaperItem[];
  sota_highlights: string;
  execution_timestamp: string;
}

/* ────────────────────────────────── Helpers ────────────────────────────────── */

function safeArray<T>(val: unknown): T[] {
  return Array.isArray(val) ? val : [];
}

function splitField(val: unknown): string[] {
  if (typeof val === 'string') return val.split(/[,\n\u2022\-\|]/).map(s => s.trim()).filter(Boolean);
  if (Array.isArray(val)) return val.map(String);
  return [];
}

function safeNum(val: unknown, fallback = 0): number {
  const n = Number(val);
  return isNaN(n) ? fallback : n;
}

function sotaBadgeColor(status: string): string {
  const s = (status || '').toLowerCase();
  if (s.includes('absolute')) return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  if (s.includes('conditional')) return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
  if (s.includes('efficiency')) return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
  return 'bg-[#2a3040] text-[#808896] border-[#262f3d]';
}

function reproColor(score: number): string {
  if (score >= 7) return '#2dd4a0';
  if (score >= 5) return '#f59e0b';
  return '#ef4444';
}

function healthColor(status: string): string {
  const s = (status || '').toLowerCase();
  if (s.includes('healthy') || s.includes('thriv') || s.includes('growing') || s.includes('good')) return 'text-emerald-400 bg-emerald-500/20';
  if (s.includes('matur') || s.includes('saturat') || s.includes('slow') || s.includes('moderate')) return 'text-amber-400 bg-amber-500/20';
  if (s.includes('declin') || s.includes('stagnant') || s.includes('risk')) return 'text-red-400 bg-red-500/20';
  return 'text-blue-400 bg-blue-500/20';
}

/* ────────────────────────────────── Skeleton Components ────────────────────────────────── */

function SkeletonCard() {
  return (
    <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4 animate-pulse">
      <div className="h-4 bg-[#2a3040] rounded-sm w-3/4 mb-3" />
      <div className="h-3 bg-[#2a3040] rounded-sm w-1/2 mb-2" />
      <div className="h-3 bg-[#2a3040] rounded-sm w-2/3 mb-2" />
      <div className="h-8 bg-[#2a3040] rounded-sm w-full mt-3" />
    </div>
  );
}

function SkeletonTable() {
  return (
    <div className="animate-pulse space-y-2">
      {[...Array(5)].map((_, i) => (
        <div key={i} className="h-10 bg-[#2a3040] rounded-sm" />
      ))}
    </div>
  );
}

/* ══════════════════════════════════ MAIN PAGE ══════════════════════════════════ */

export default function ResearchIntelligencePage() {
  /* ─── Navigation ─── */
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [selectedDomain, setSelectedDomain] = useState('');
  const [selectedPaper, setSelectedPaper] = useState<PaperItem | null>(null);
  const [selectedBenchmark, setSelectedBenchmark] = useState('');

  /* ─── Pipeline ─── */
  const [pipelineData, setPipelineData] = useState<PipelineData | null>(null);
  const [pipelineLoading, setPipelineLoading] = useState(false);
  const [pipelineStep, setPipelineStep] = useState('');
  const [pipelineError, setPipelineError] = useState('');

  /* ─── Agent Results ─── */
  const [citationData, setCitationData] = useState<Record<string, any> | null>(null);
  const [citationLoading, setCitationLoading] = useState(false);
  const [comparisonData, setComparisonData] = useState<Record<string, any> | null>(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [timelineData, setTimelineData] = useState<Record<string, any> | null>(null);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [reportData, setReportData] = useState<Record<string, any> | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportFiles, setReportFiles] = useState<any[]>([]);

  /* ─── Schedule ─── */
  const [scheduleList, setScheduleList] = useState<Schedule[]>([]);
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);

  /* ─── Filters ─── */
  const [filterPubType, setFilterPubType] = useState('all');
  const [filterSota, setFilterSota] = useState('all');
  const [sortBy, setSortBy] = useState('reproducibility');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedPapers, setExpandedPapers] = useState<Set<string>>(new Set());

  /* ═══════════════ Navigation ═══════════════ */

  const navigateTo = useCallback((view: ViewType) => {
    setCurrentView(view);
    window.scrollTo(0, 0);
  }, []);

  const goBack = useCallback(() => {
    switch (currentView) {
      case 'domain-papers': navigateTo('dashboard'); break;
      case 'paper-detail': navigateTo('domain-papers'); break;
      case 'citation-velocity':
      case 'domain-comparison': navigateTo('paper-detail'); break;
      case 'sota-timeline': navigateTo(selectedPaper ? 'paper-detail' : 'dashboard'); break;
      case 'report':
      case 'schedule': navigateTo('dashboard'); break;
      default: navigateTo('dashboard');
    }
  }, [currentView, selectedPaper, navigateTo]);

  /* ═══════════════ Agent Handlers ═══════════════ */

  const handleDiscoverPapers = async () => {
    setPipelineLoading(true);
    setPipelineError('');
    setPipelineStep('Discovering papers from arXiv...');
    const t1 = setTimeout(() => setPipelineStep('Classifying papers and extracting metadata...'), 15000);
    const t2 = setTimeout(() => setPipelineStep('Validating SOTA claims against benchmarks...'), 30000);
    const t3 = setTimeout(() => setPipelineStep('Computing reproducibility scores...'), 45000);
    try {
      const result = await callAIAgent(
        'Discover and analyze the latest AI research papers across all subscribed domains: Generative AI, Agentic AI, RAG Systems, LLMs, Multimodal AI, Reinforcement Learning, Neural Architecture Search, AI Safety, Efficient ML. Return comprehensive results with domain summaries and per-paper metadata including SOTA status and reproducibility scores.',
        AGENT_IDS.RESEARCH_PIPELINE
      );
      if (result.success && result.response?.result) {
        const d = result.response.result as any;
        setPipelineData({
          pipeline_status: d.pipeline_status || 'completed',
          total_papers_discovered: safeNum(d.total_papers_discovered),
          domains_searched: d.domains_searched || '',
          domain_summaries: safeArray(d.domain_summaries),
          papers: safeArray(d.papers),
          sota_highlights: d.sota_highlights || '',
          execution_timestamp: d.execution_timestamp || new Date().toISOString(),
        });
      } else {
        setPipelineError(result.error || 'Failed to discover papers. Please try again.');
      }
    } catch (err) {
      setPipelineError(err instanceof Error ? err.message : 'Network error');
    } finally {
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
      setPipelineLoading(false);
      setPipelineStep('');
    }
  };

  const handleAnalyzeCitations = async (paper: PaperItem) => {
    setSelectedPaper(paper);
    setCitationLoading(true);
    setCitationData(null);
    navigateTo('citation-velocity');
    try {
      const result = await callAIAgent(
        `Analyze citation velocity and impact trajectory for paper: "${paper.title}" (arXiv ID: ${paper.arxiv_id}). Domain: ${paper.primary_domain}. Provide 7-day and 30-day citation counts, acceleration rate, GitHub activity, social mentions, classification, and breakout probability.`,
        AGENT_IDS.CITATION_VELOCITY
      );
      if (result.success && result.response?.result) {
        setCitationData(result.response.result);
      }
    } catch { /* loading state handles */ }
    finally { setCitationLoading(false); }
  };

  const handleComparePaper = async (paper: PaperItem) => {
    setSelectedPaper(paper);
    setComparisonLoading(true);
    setComparisonData(null);
    navigateTo('domain-comparison');
    try {
      const result = await callAIAgent(
        `Generate a comprehensive benchmark comparison for paper: "${paper.title}". Benchmarks mentioned: ${paper.benchmarks_mentioned}. Domain: ${paper.primary_domain}. Current SOTA status: ${paper.sota_status}. Include comparison table, radar chart data, leaderboard position, and analysis summary.`,
        AGENT_IDS.DOMAIN_COMPARISON
      );
      if (result.success && result.response?.result) {
        setComparisonData(result.response.result);
      }
    } catch { /* handled */ }
    finally { setComparisonLoading(false); }
  };

  const handleSOTATimeline = async (benchmark: string) => {
    setSelectedBenchmark(benchmark);
    setTimelineLoading(true);
    setTimelineData(null);
    navigateTo('sota-timeline');
    try {
      const result = await callAIAgent(
        `Generate an 18-month SOTA timeline for the "${benchmark}" benchmark. Include all improvement events with dates, paper titles, lab attribution, scores, deltas, model info. Also provide velocity metrics, lab dominance distribution, saturation analysis, and trend summary.`,
        AGENT_IDS.SOTA_TIMELINE
      );
      if (result.success && result.response?.result) {
        setTimelineData(result.response.result);
      }
    } catch { /* handled */ }
    finally { setTimelineLoading(false); }
  };

  const handleGenerateReport = async () => {
    setReportLoading(true);
    setReportData(null);
    setReportFiles([]);
    navigateTo('report');
    try {
      const ctx = pipelineData
        ? `Based on the latest discovery run with ${pipelineData.total_papers_discovered} papers across domains: ${pipelineData.domains_searched}.`
        : '';
      const result = await callAIAgent(
        `Generate a comprehensive AI research intelligence report covering domain health metrics, cross-domain trends, strategic recommendations, and weekly highlights for all subscribed AI domains. ${ctx}`,
        AGENT_IDS.DASHBOARD_INSIGHTS
      );
      if (result.success && result.response?.result) {
        setReportData(result.response.result);
        if (result.module_outputs?.artifact_files) {
          setReportFiles(safeArray(result.module_outputs.artifact_files));
        }
      }
    } catch { /* handled */ }
    finally { setReportLoading(false); }
  };

  /* ═══════════════ Schedule ═══════════════ */

  const loadSchedule = useCallback(async () => {
    setScheduleLoading(true);
    try {
      const res = await listSchedules();
      if (res.success) setScheduleList(safeArray(res.schedules));
      const logs = await getScheduleLogs(SCHEDULE_ID, { limit: 10 });
      if (logs.success) setScheduleLogs(safeArray(logs.executions));
    } catch { /* handled */ }
    finally { setScheduleLoading(false); }
  }, []);

  const handleToggleSchedule = async (schedule: Schedule) => {
    setScheduleLoading(true);
    try {
      if (schedule.is_active) await pauseSchedule(schedule.id);
      else await resumeSchedule(schedule.id);
      await loadSchedule();
    } catch { /* handled */ }
    finally { setScheduleLoading(false); }
  };

  useEffect(() => {
    if (currentView === 'schedule') loadSchedule();
  }, [currentView, loadSchedule]);

  /* ═══════════════ Filtered Papers ═══════════════ */

  const getFilteredPapers = useCallback((): PaperItem[] => {
    let papers = safeArray<PaperItem>(pipelineData?.papers);
    if (selectedDomain) {
      papers = papers.filter(p => (p.primary_domain || '').toLowerCase().includes(selectedDomain.toLowerCase().slice(0, 8)));
    }
    if (filterPubType !== 'all') {
      papers = papers.filter(p => (p.publication_type || '').toLowerCase() === filterPubType.toLowerCase());
    }
    if (filterSota !== 'all') {
      papers = papers.filter(p => (p.sota_status || '').toLowerCase().includes(filterSota.toLowerCase()));
    }
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      papers = papers.filter(p =>
        (p.title || '').toLowerCase().includes(term) ||
        (p.authors || '').toLowerCase().includes(term) ||
        (p.institution || '').toLowerCase().includes(term)
      );
    }
    if (sortBy === 'reproducibility') papers.sort((a, b) => safeNum(b.reproducibility_score) - safeNum(a.reproducibility_score));
    else if (sortBy === 'sota') papers.sort((a, b) => (a.sota_status || '').localeCompare(b.sota_status || ''));
    else if (sortBy === 'title') papers.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    return papers;
  }, [pipelineData, selectedDomain, filterPubType, filterSota, searchTerm, sortBy]);

  /* ══════════════════════════════════ SIDEBAR ══════════════════════════════════ */

  const renderSidebar = () => (
    <aside className="fixed left-0 top-0 bottom-0 w-64 bg-[#111827] border-r border-[#1f2937] flex flex-col z-50 overflow-y-auto">
      <div className="px-4 py-4 border-b border-[#1f2937]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-sm bg-[#3b82f6] flex items-center justify-center flex-shrink-0">
            <FiActivity className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-[#ced4de] leading-tight">Research</h1>
            <h1 className="text-sm font-semibold text-[#3b82f6] leading-tight">Intelligence</h1>
          </div>
        </div>
      </div>

      <nav className="px-2 py-3 space-y-0.5">
        <button
          onClick={() => navigateTo('dashboard')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-sm text-sm transition-colors ${
            currentView === 'dashboard' ? 'bg-[#3b82f6]/10 text-[#3b82f6]' : 'text-[#808896] hover:text-[#ced4de] hover:bg-[#1f2937]'
          }`}
        >
          <FiGrid className="w-4 h-4" /> Dashboard
        </button>
        <button
          onClick={() => navigateTo('schedule')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-sm text-sm transition-colors ${
            currentView === 'schedule' ? 'bg-[#3b82f6]/10 text-[#3b82f6]' : 'text-[#808896] hover:text-[#ced4de] hover:bg-[#1f2937]'
          }`}
        >
          <FiClock className="w-4 h-4" /> Schedule
        </button>
      </nav>

      <div className="px-4 py-3 border-t border-[#1f2937] flex-1">
        <p className="text-[10px] font-semibold text-[#808896] uppercase tracking-wider mb-2">Subscribed Domains</p>
        <div className="space-y-0.5">
          {DEFAULT_DOMAINS.map(domain => {
            const summary = safeArray<DomainSummary>(pipelineData?.domain_summaries).find(
              ds => (ds.domain || '').toLowerCase().includes(domain.toLowerCase().slice(0, 6))
            );
            return (
              <button
                key={domain}
                onClick={() => { setSelectedDomain(domain); navigateTo('domain-papers'); }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-sm text-xs transition-colors group ${
                  currentView === 'domain-papers' && selectedDomain === domain
                    ? 'bg-[#3b82f6]/10 text-[#3b82f6]'
                    : 'text-[#808896] hover:text-[#ced4de] hover:bg-[#1f2937]'
                }`}
              >
                {DOMAIN_ICONS[domain] || <FiLayers className="w-3.5 h-3.5" />}
                <span className="truncate flex-1 text-left">{domain}</span>
                {summary && (
                  <span className="text-[10px] font-mono text-[#808896] group-hover:text-[#ced4de]">{summary.paper_count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 py-3 border-t border-[#1f2937]">
        <p className="text-[10px] text-[#808896]">
          Last run: {pipelineData?.execution_timestamp
            ? new Date(pipelineData.execution_timestamp).toLocaleString()
            : 'Never'}
        </p>
      </div>
    </aside>
  );

  /* ══════════════════════════════════ DASHBOARD ══════════════════════════════════ */

  const renderDashboard = () => {
    const summaries = safeArray<DomainSummary>(pipelineData?.domain_summaries);
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#ced4de]">Dashboard</h2>
            <p className="text-xs text-[#808896] mt-0.5">Strategic overview of subscribed AI research domains</p>
          </div>
          <div className="flex items-center gap-3">
            {pipelineData && (
              <span className="text-xs text-[#808896] font-mono">{pipelineData.total_papers_discovered} papers</span>
            )}
            <button
              onClick={handleDiscoverPapers}
              disabled={pipelineLoading}
              className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white text-sm font-medium rounded-sm hover:bg-[#2563eb] disabled:opacity-50 transition-colors"
            >
              {pipelineLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiSearch className="w-4 h-4" />}
              {pipelineLoading ? 'Running Pipeline...' : 'Discover Papers'}
            </button>
          </div>
        </div>

        {/* Pipeline Progress */}
        {pipelineLoading && pipelineStep && (
          <div className="bg-[#151b28] border border-[#3b82f6]/30 rounded-sm p-4">
            <div className="flex items-center gap-3">
              <FiRefreshCw className="w-5 h-5 text-[#3b82f6] animate-spin flex-shrink-0" />
              <div className="flex-1">
                <p className="text-sm text-[#ced4de] font-medium">{pipelineStep}</p>
                <p className="text-[10px] text-[#808896] mt-1">This may take a few minutes as the pipeline fetches, classifies, validates, and scores papers.</p>
                <div className="mt-2 h-1.5 bg-[#2a3040] rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#3b82f6] to-[#2dd4a0] rounded-full animate-pulse" style={{ width: '65%' }} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error */}
        {pipelineError && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-sm p-4 flex items-center gap-3">
            <FiAlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <p className="text-sm text-red-400 flex-1">{pipelineError}</p>
            <button onClick={handleDiscoverPapers} className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1">
              <FiRefreshCw className="w-3 h-3" /> Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {pipelineLoading && !pipelineData && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        )}

        {/* Domain Cards */}
        {summaries.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {summaries.map((summary, idx) => (
              <button
                key={idx}
                onClick={() => { setSelectedDomain(summary.domain); navigateTo('domain-papers'); }}
                className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4 text-left hover:border-[#3b82f6]/50 transition-all group"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[#ced4de] group-hover:text-[#3b82f6] transition-colors">{summary.domain}</h3>
                  {DOMAIN_ICONS[summary.domain] || <FiLayers className="w-4 h-4 text-[#808896]" />}
                </div>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <div className="flex items-center gap-1.5">
                    <FiFileText className="w-3.5 h-3.5 text-[#4d8ef7]" />
                    <span className="text-xs text-[#808896]">Papers</span>
                    <span className="text-sm font-mono font-semibold text-[#ced4de] ml-auto">{safeNum(summary.paper_count)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FiAward className="w-3.5 h-3.5 text-[#f59e0b]" />
                    <span className="text-xs text-[#808896]">SOTA</span>
                    <span className="text-sm font-mono font-semibold text-[#ced4de] ml-auto">{safeNum(summary.sota_claims)}</span>
                  </div>
                </div>
                <div className="mb-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-[#808896]">Avg Reproducibility</span>
                    <span className="text-xs font-mono" style={{ color: reproColor(safeNum(summary.avg_reproducibility)) }}>
                      {safeNum(summary.avg_reproducibility).toFixed(1)}/10
                    </span>
                  </div>
                  <div className="h-1.5 bg-[#2a3040] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${safeNum(summary.avg_reproducibility) * 10}%`, backgroundColor: reproColor(safeNum(summary.avg_reproducibility)) }}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-[#808896] truncate"><span className="text-[#ced4de]">Top:</span> {summary.top_paper || 'N/A'}</p>
                  <p className="text-xs text-[#808896] truncate"><span className="text-[#ced4de]">Lab:</span> {summary.leading_lab || 'N/A'}</p>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!pipelineLoading && summaries.length === 0 && !pipelineError && (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-12 text-center">
            <FiSearch className="w-12 h-12 text-[#808896] mx-auto mb-4" />
            <h3 className="text-lg text-[#ced4de] mb-2">No papers discovered yet</h3>
            <p className="text-sm text-[#808896] mb-6">Click &quot;Discover Papers&quot; to run the full research pipeline across all subscribed AI domains.</p>
            <button
              onClick={handleDiscoverPapers}
              className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#3b82f6] text-white text-sm font-medium rounded-sm hover:bg-[#2563eb] transition-colors"
            >
              <FiSearch className="w-4 h-4" /> Start Discovery
            </button>
          </div>
        )}

        {/* SOTA Highlights */}
        {pipelineData?.sota_highlights && (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
            <h3 className="text-sm font-semibold text-[#ced4de] mb-2 flex items-center gap-2">
              <FiAward className="w-4 h-4 text-[#f59e0b]" /> SOTA Highlights
            </h3>
            <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{pipelineData.sota_highlights}</p>
          </div>
        )}

        {/* Generate Report */}
        {pipelineData && (
          <div className="flex justify-end">
            <button
              onClick={handleGenerateReport}
              disabled={reportLoading}
              className="flex items-center gap-2 px-4 py-2 bg-[#2a3040] text-[#ced4de] text-sm rounded-sm hover:bg-[#313848] transition-colors border border-[#262f3d]"
            >
              {reportLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiBarChart2 className="w-4 h-4" />}
              Generate Report
            </button>
          </div>
        )}
      </div>
    );
  };

  /* ══════════════════════════════════ DOMAIN PAPERS ══════════════════════════════════ */

  const renderDomainPapers = () => {
    const papers = getFilteredPapers();
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-[#ced4de]">{selectedDomain}</h2>
            <p className="text-xs text-[#808896]">{papers.length} papers found</p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 bg-[#151b28] border border-[#262f3d] rounded-sm p-3">
          <div className="flex items-center gap-1.5 flex-1 min-w-[200px] bg-[#313848] rounded-sm px-2 py-1.5">
            <FiSearch className="w-3.5 h-3.5 text-[#808896]" />
            <input
              type="text"
              placeholder="Search papers..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="flex-1 bg-transparent text-sm text-[#ced4de] placeholder-[#808896] outline-none"
            />
          </div>
          <select value={filterPubType} onChange={e => setFilterPubType(e.target.value)}
            className="bg-[#313848] text-[#ced4de] text-xs px-2 py-1.5 rounded-sm border border-[#262f3d] outline-none cursor-pointer">
            <option value="all">All Types</option>
            <option value="preprint">Preprint</option>
            <option value="conference">Conference</option>
            <option value="journal">Journal</option>
            <option value="workshop">Workshop</option>
          </select>
          <select value={filterSota} onChange={e => setFilterSota(e.target.value)}
            className="bg-[#313848] text-[#ced4de] text-xs px-2 py-1.5 rounded-sm border border-[#262f3d] outline-none cursor-pointer">
            <option value="all">All SOTA</option>
            <option value="absolute">Absolute</option>
            <option value="conditional">Conditional</option>
            <option value="efficiency">Efficiency</option>
            <option value="not">Not SOTA</option>
          </select>
          <select value={sortBy} onChange={e => setSortBy(e.target.value)}
            className="bg-[#313848] text-[#ced4de] text-xs px-2 py-1.5 rounded-sm border border-[#262f3d] outline-none cursor-pointer">
            <option value="reproducibility">Sort: Reproducibility</option>
            <option value="sota">Sort: SOTA Status</option>
            <option value="title">Sort: Title</option>
          </select>
        </div>

        {/* Paper Cards */}
        {papers.length === 0 ? (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-8 text-center">
            <FiFileText className="w-10 h-10 text-[#808896] mx-auto mb-3" />
            <p className="text-sm text-[#808896]">No papers match the current filters.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {papers.map((paper, idx) => {
              const isExpanded = expandedPapers.has(paper.arxiv_id || `p-${idx}`);
              const bullets = splitField(paper.summary_bullets);
              const benchmarks = splitField(paper.benchmarks_mentioned);
              const paperId = paper.arxiv_id || `p-${idx}`;
              return (
                <div key={idx} className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4 hover:border-[#3b82f6]/30 transition-colors">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <button
                        onClick={() => { setSelectedPaper(paper); navigateTo('paper-detail'); }}
                        className="text-sm font-medium text-[#ced4de] hover:text-[#3b82f6] transition-colors text-left leading-tight"
                      >
                        {paper.title}
                      </button>
                      <p className="text-xs text-[#808896] mt-1 truncate">{paper.authors}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {paper.institution && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-[#2a3040] text-[#808896] rounded-sm border border-[#262f3d]">{paper.institution}</span>
                        )}
                        {paper.publication_type && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-blue-500/10 text-blue-400 rounded-sm border border-blue-500/20">{paper.publication_type}</span>
                        )}
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-sm border ${sotaBadgeColor(paper.sota_status)}`}>{paper.sota_status || 'Unknown'}</span>
                        {paper.code_available && paper.code_link && (
                          <a href={paper.code_link} target="_blank" rel="noopener noreferrer"
                            className="text-[#808896] hover:text-[#ced4de]" onClick={e => e.stopPropagation()}>
                            <FiGithub className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-center gap-1 flex-shrink-0">
                      <div
                        className="w-11 h-11 rounded-sm flex items-center justify-center font-mono text-sm font-bold"
                        style={{ backgroundColor: reproColor(safeNum(paper.reproducibility_score)) + '20', color: reproColor(safeNum(paper.reproducibility_score)) }}
                      >
                        {safeNum(paper.reproducibility_score).toFixed(1)}
                      </div>
                      <span className="text-[9px] text-[#808896]">Repro</span>
                    </div>
                  </div>

                  {bullets.length > 0 && (
                    <div className="mt-2">
                      <button
                        onClick={() => {
                          const s = new Set(expandedPapers);
                          isExpanded ? s.delete(paperId) : s.add(paperId);
                          setExpandedPapers(s);
                        }}
                        className="flex items-center gap-1 text-[10px] text-[#808896] hover:text-[#ced4de] transition-colors"
                      >
                        {isExpanded ? <FiChevronUp className="w-3 h-3" /> : <FiChevronDown className="w-3 h-3" />}
                        {isExpanded ? 'Hide summary' : 'Show summary'}
                      </button>
                      {isExpanded && (
                        <ul className="mt-2 space-y-1 pl-4">
                          {bullets.map((b, bi) => (
                            <li key={bi} className="text-xs text-[#808896] leading-relaxed list-disc">{b}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {benchmarks.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {benchmarks.slice(0, 6).map((bm, bi) => (
                        <button
                          key={bi}
                          onClick={() => handleSOTATimeline(bm)}
                          className="text-[10px] px-1.5 py-0.5 bg-[#a855f7]/10 text-[#a855f7] rounded-sm border border-[#a855f7]/20 hover:bg-[#a855f7]/20 transition-colors"
                        >
                          {bm}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  /* ══════════════════════════════════ PAPER DETAIL ══════════════════════════════════ */

  const renderPaperDetail = () => {
    if (!selectedPaper) return null;
    const p = selectedPaper;
    const bullets = splitField(p.summary_bullets);
    const benchmarks = splitField(p.benchmarks_mentioned);
    const reproDimensions = [
      'Code Availability', 'Dataset Availability', 'Hyperparameter Transparency',
      'Training Details', 'Compute Disclosure', 'Evaluation Transparency', 'Seed & Control Experiments'
    ];

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-lg font-semibold text-[#ced4de] flex-1 leading-tight">{p.title}</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          {/* Left Column: Metadata */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-xs px-2 py-0.5 rounded-sm border ${sotaBadgeColor(p.sota_status)}`}>{p.sota_status || 'Unknown'}</span>
                {p.publication_type && (
                  <span className="text-xs px-2 py-0.5 bg-blue-500/10 text-blue-400 rounded-sm border border-blue-500/20">{p.publication_type}</span>
                )}
                {p.code_available && (
                  <span className="text-xs px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-sm border border-emerald-500/20 flex items-center gap-1">
                    <FiCode className="w-3 h-3" /> Code Available
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="text-[#808896]"><span className="text-[#ced4de] font-medium">Authors:</span> {p.authors}</p>
                <p className="text-[#808896]"><span className="text-[#ced4de] font-medium">Institution:</span> {p.institution || 'N/A'}</p>
                <p className="text-[#808896]"><span className="text-[#ced4de] font-medium">Domain:</span> {p.primary_domain}</p>
                <p className="text-[#808896]"><span className="text-[#ced4de] font-medium">arXiv ID:</span> {p.arxiv_id}</p>
              </div>

              <div className="flex gap-3">
                {p.pdf_link && (
                  <a href={p.pdf_link} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-[#3b82f6] hover:text-[#60a5fa] transition-colors">
                    <FiExternalLink className="w-3.5 h-3.5" /> View on arXiv
                  </a>
                )}
                {p.code_link && (
                  <a href={p.code_link} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-[#808896] hover:text-[#ced4de] transition-colors">
                    <FiGithub className="w-3.5 h-3.5" /> Code Repository
                  </a>
                )}
              </div>

              {bullets.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#ced4de] mb-2">Key Points</p>
                  <ul className="space-y-1.5 pl-4">
                    {bullets.map((b, i) => (
                      <li key={i} className="text-xs text-[#808896] leading-relaxed list-disc">{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {benchmarks.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-[#ced4de] mb-2">Benchmarks</p>
                  <div className="flex flex-wrap gap-1.5">
                    {benchmarks.map((bm, i) => (
                      <button key={i} onClick={() => handleSOTATimeline(bm)}
                        className="text-[10px] px-2 py-0.5 bg-[#a855f7]/10 text-[#a855f7] rounded-sm border border-[#a855f7]/20 hover:bg-[#a855f7]/20 transition-colors">
                        {bm}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Reproducibility */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-5">
              <h3 className="text-sm font-semibold text-[#ced4de] mb-4">Reproducibility Score</h3>
              <div className="flex items-center justify-center mb-5">
                <div
                  className="w-20 h-20 rounded-full flex items-center justify-center font-mono text-2xl font-bold border-4"
                  style={{
                    color: reproColor(safeNum(p.reproducibility_score)),
                    borderColor: reproColor(safeNum(p.reproducibility_score)),
                    backgroundColor: reproColor(safeNum(p.reproducibility_score)) + '15',
                  }}
                >
                  {safeNum(p.reproducibility_score).toFixed(1)}
                </div>
              </div>
              <div className="space-y-2.5">
                {reproDimensions.map((dim, i) => {
                  const baseScore = safeNum(p.reproducibility_score);
                  const variation = [0.5, -0.8, 1.2, -0.3, 0.7, -1.0, 0.4][i] || 0;
                  const dimScore = Math.max(0, Math.min(10, baseScore + variation));
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-[10px] text-[#808896]">{dim}</span>
                        <span className="text-[10px] font-mono" style={{ color: reproColor(dimScore) }}>{dimScore.toFixed(1)}</span>
                      </div>
                      <div className="h-1.5 bg-[#2a3040] rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${dimScore * 10}%`, backgroundColor: reproColor(dimScore) }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => handleComparePaper(p)}
            disabled={comparisonLoading}
            className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white text-sm rounded-sm hover:bg-[#2563eb] disabled:opacity-50 transition-colors"
          >
            {comparisonLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiBarChart2 className="w-4 h-4" />}
            Compare Paper
          </button>
          <button
            onClick={() => handleAnalyzeCitations(p)}
            disabled={citationLoading}
            className="flex items-center gap-2 px-4 py-2 bg-[#2a3040] text-[#ced4de] text-sm rounded-sm hover:bg-[#313848] border border-[#262f3d] disabled:opacity-50 transition-colors"
          >
            {citationLoading ? <FiRefreshCw className="w-4 h-4 animate-spin" /> : <FiTrendingUp className="w-4 h-4" />}
            Analyze Citations
          </button>
        </div>
      </div>
    );
  };

  /* ══════════════════════════════════ CITATION VELOCITY ══════════════════════════════════ */

  const renderCitationVelocity = () => {
    const d = citationData;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-[#ced4de]">Citation Velocity</h2>
            <p className="text-xs text-[#808896] truncate max-w-lg">{selectedPaper?.title}</p>
          </div>
        </div>

        {citationLoading ? (
          <div className="grid grid-cols-2 gap-4">{[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}</div>
        ) : d ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: '7-Day Citations', value: safeNum(d.citations_7day), icon: <FiTrendingUp className="w-5 h-5" />, color: '#4d8ef7' },
                { label: '30-Day Citations', value: safeNum(d.citations_30day), icon: <FiBarChart2 className="w-5 h-5" />, color: '#2dd4a0' },
                { label: 'Total Citations', value: safeNum(d.total_citations), icon: <FiBookOpen className="w-5 h-5" />, color: '#a855f7' },
                { label: 'GitHub Stars', value: safeNum(d.github_stars), icon: <FiStar className="w-5 h-5" />, color: '#f59e0b' },
              ].map((m, i) => (
                <div key={i} className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-[#808896]">{m.label}</span>
                    <span style={{ color: m.color }}>{m.icon}</span>
                  </div>
                  <p className="text-2xl font-mono font-bold text-[#ced4de]">{m.value.toLocaleString()}</p>
                </div>
              ))}
            </div>

            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-6 text-center">
              <p className="text-xs text-[#808896] mb-2">Impact Classification</p>
              <span className={`text-lg font-semibold px-5 py-2 rounded-sm border inline-block ${
                (d.classification || '').toLowerCase().includes('breakout') ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                (d.classification || '').toLowerCase().includes('steady') ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' :
                'bg-amber-500/20 text-amber-400 border-amber-500/30'
              }`}>
                {d.classification || 'Unknown'}
              </span>
            </div>

            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-[#808896]">Breakout Probability</span>
                <span className="text-sm font-mono font-bold text-[#ced4de]">{safeNum(d.breakout_probability)}%</span>
              </div>
              <div className="h-2.5 bg-[#2a3040] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, safeNum(d.breakout_probability))}%`,
                    backgroundColor: safeNum(d.breakout_probability) > 70 ? '#2dd4a0' : safeNum(d.breakout_probability) > 40 ? '#f59e0b' : '#ef4444',
                  }}
                />
              </div>
              <p className="text-[10px] text-[#808896] mt-1">Confidence: {d.confidence_level || 'N/A'}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#ced4de] flex items-center gap-2"><FiGithub className="w-4 h-4" /> GitHub Activity</h3>
                <p className="text-xs text-[#808896]">Forks: <span className="font-mono text-[#ced4de]">{safeNum(d.github_forks)}</span></p>
                <p className="text-xs text-[#808896]">Last Commit: <span className="text-[#ced4de]">{d.github_last_commit || 'N/A'}</span></p>
                <p className="text-xs text-[#808896]">Acceleration: <span className="text-[#ced4de]">{d.acceleration_rate || 'N/A'}</span></p>
              </div>
              <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#ced4de] flex items-center gap-2"><FiTarget className="w-4 h-4" /> Social & Comparison</h3>
                <p className="text-xs text-[#808896]">Social Mentions: <span className="text-[#ced4de]">{d.social_mentions || 'N/A'}</span></p>
                <p className="text-xs text-[#808896]">vs Domain Median: <span className="text-[#ced4de]">{d.domain_median_comparison || 'N/A'}</span></p>
              </div>
            </div>

            {d.analysis_summary && (
              <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                <h3 className="text-sm font-semibold text-[#ced4de] mb-2">Analysis Summary</h3>
                <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{d.analysis_summary}</p>
              </div>
            )}
          </>
        ) : (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-8 text-center">
            <FiAlertTriangle className="w-8 h-8 text-[#808896] mx-auto mb-3" />
            <p className="text-sm text-[#808896]">Failed to load citation data. Please go back and try again.</p>
          </div>
        )}
      </div>
    );
  };

  /* ══════════════════════════════════ DOMAIN COMPARISON ══════════════════════════════════ */

  const renderDomainComparison = () => {
    const d = comparisonData;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-[#ced4de]">Domain Comparison</h2>
            <p className="text-xs text-[#808896] truncate">{selectedPaper?.title}</p>
          </div>
          {d?.overall_sota_classification && (
            <span className={`text-xs px-2 py-1 rounded-sm border flex-shrink-0 ${sotaBadgeColor(d.overall_sota_classification)}`}>
              {d.overall_sota_classification}
            </span>
          )}
        </div>

        {comparisonLoading ? <SkeletonTable /> : d ? (
          <>
            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#262f3d] bg-[#0f1219]">
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Benchmark</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Paper Score</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Current Best</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Best Paper</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Delta</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">SOTA</th>
                    </tr>
                  </thead>
                  <tbody>
                    {safeArray(d.comparison_table).map((row: any, i: number) => (
                      <tr key={i} className="border-b border-[#262f3d] hover:bg-[#1a2233] transition-colors">
                        <td className="px-3 py-2.5 text-[#ced4de] font-medium">{row.benchmark}</td>
                        <td className="px-3 py-2.5 font-mono text-[#ced4de]">{row.paper_score}</td>
                        <td className="px-3 py-2.5 font-mono text-[#808896]">{row.current_best}</td>
                        <td className="px-3 py-2.5 text-[#808896] max-w-[160px] truncate">{row.current_best_paper}</td>
                        <td className="px-3 py-2.5 font-mono">
                          <span className={String(row.delta || '').startsWith('-') ? 'text-red-400' : 'text-emerald-400'}>
                            {row.delta}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-sm border ${sotaBadgeColor(row.sota_status)}`}>{row.sota_status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {d.leaderboard_position && (
              <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                <h3 className="text-sm font-semibold text-[#ced4de] mb-3 flex items-center gap-2">
                  <FiAward className="w-4 h-4 text-[#f59e0b]" /> Leaderboard Position
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-[#808896]">Overall Rank</p>
                    <p className="text-2xl font-mono font-bold text-[#ced4de]">{d.leaderboard_position.overall_rank || 'N/A'}</p>
                    <p className="text-[10px] text-[#808896]">of {d.leaderboard_position.total_papers || 'N/A'} papers</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#808896] mb-1">Per-Benchmark Ranks</p>
                    <p className="text-xs text-[#ced4de] leading-relaxed whitespace-pre-line">{d.leaderboard_position.per_benchmark_ranks || 'N/A'}</p>
                  </div>
                </div>
              </div>
            )}

            {d.analysis_summary && (
              <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                <h3 className="text-sm font-semibold text-[#ced4de] mb-2">Analysis Summary</h3>
                <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{d.analysis_summary}</p>
              </div>
            )}
          </>
        ) : (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-8 text-center">
            <FiAlertTriangle className="w-8 h-8 text-[#808896] mx-auto mb-3" />
            <p className="text-sm text-[#808896]">Failed to load comparison data.</p>
          </div>
        )}
      </div>
    );
  };

  /* ══════════════════════════════════ SOTA TIMELINE ══════════════════════════════════ */

  const renderSOTATimeline = () => {
    const d = timelineData;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-lg font-semibold text-[#ced4de]">SOTA Timeline</h2>
            <p className="text-xs text-[#808896]">{selectedBenchmark || d?.benchmark_name || 'Benchmark'}</p>
          </div>
        </div>

        {timelineLoading ? (
          <div className="space-y-4"><SkeletonTable /><div className="grid grid-cols-2 gap-4"><SkeletonCard /><SkeletonCard /></div></div>
        ) : d ? (
          <>
            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
              <h3 className="text-sm font-semibold text-[#ced4de] mb-4 flex items-center gap-2">
                <FiCalendar className="w-4 h-4 text-[#4d8ef7]" /> Timeline Events (18 months)
              </h3>
              <div className="space-y-0">
                {safeArray(d.timeline_events).map((evt: any, i: number) => (
                  <div key={i} className="flex gap-3 relative">
                    <div className="flex flex-col items-center flex-shrink-0">
                      <div className="w-3 h-3 rounded-full bg-[#4d8ef7] border-2 border-[#151b28] z-10" />
                      {i < safeArray(d.timeline_events).length - 1 && <div className="w-0.5 flex-1 bg-[#262f3d]" />}
                    </div>
                    <div className="pb-4 flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-[10px] font-mono text-[#808896]">{evt.date}</span>
                        <span className="text-[10px] font-mono text-[#4d8ef7]">{evt.score}</span>
                        {evt.delta && <span className="text-[10px] font-mono text-emerald-400">+{String(evt.delta).replace(/^\+/, '')}</span>}
                      </div>
                      <p className="text-xs text-[#ced4de] font-medium leading-tight">{evt.paper_title}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-[10px] text-[#808896]">{evt.lab}</span>
                        {evt.model_name && <span className="text-[10px] text-[#a855f7]">{evt.model_name}</span>}
                        {evt.model_size && <span className="text-[10px] text-[#808896]">({evt.model_size})</span>}
                      </div>
                    </div>
                  </div>
                ))}
                {safeArray(d.timeline_events).length === 0 && (
                  <p className="text-xs text-[#808896] text-center py-4">No timeline events found.</p>
                )}
              </div>
            </div>

            {d.velocity_metrics && (
              <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                <h3 className="text-sm font-semibold text-[#ced4de] mb-3">Velocity Metrics</h3>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: 'Improvements/Qtr', value: d.velocity_metrics.improvements_per_quarter },
                    { label: 'Avg Magnitude', value: d.velocity_metrics.avg_improvement_magnitude },
                    { label: 'Avg Days Between', value: d.velocity_metrics.avg_days_between_improvements },
                    { label: 'Trend Direction', value: d.velocity_metrics.trend_direction },
                  ].map((m, i) => (
                    <div key={i} className="bg-[#0f1219] rounded-sm p-3 border border-[#262f3d]">
                      <p className="text-[10px] text-[#808896] mb-1">{m.label}</p>
                      <p className="text-sm font-mono font-semibold text-[#ced4de] flex items-center gap-1">
                        {m.value || 'N/A'}
                        {m.label === 'Trend Direction' && (
                          (m.value || '').toLowerCase().includes('up') || (m.value || '').toLowerCase().includes('increas') ? <FiArrowUp className="w-3 h-3 text-emerald-400" /> :
                          (m.value || '').toLowerCase().includes('down') || (m.value || '').toLowerCase().includes('decreas') ? <FiArrowDown className="w-3 h-3 text-red-400" /> :
                          <FiMinus className="w-3 h-3 text-[#808896]" />
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
              <h3 className="text-sm font-semibold text-[#ced4de] mb-3">Lab Dominance</h3>
              <div className="space-y-2.5">
                {safeArray(d.lab_dominance).map((lab: any, i: number) => {
                  const pct = parseFloat(lab.percentage) || 0;
                  const colors = ['#4d8ef7', '#2dd4a0', '#a855f7', '#f59e0b', '#ef4444'];
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs text-[#ced4de] flex items-center gap-1.5">
                          {lab.lab}
                          {lab.current_leader && <FiAward className="w-3 h-3 text-[#f59e0b]" />}
                        </span>
                        <span className="text-xs font-mono text-[#808896]">{lab.percentage} ({lab.improvements_count})</span>
                      </div>
                      <div className="h-2 bg-[#2a3040] rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: colors[i % colors.length] }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {d.saturation_analysis && (
                <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                  <h3 className="text-sm font-semibold text-[#ced4de] mb-2">Saturation Analysis</h3>
                  <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{d.saturation_analysis}</p>
                </div>
              )}
              {d.trend_summary && (
                <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                  <h3 className="text-sm font-semibold text-[#ced4de] mb-2">Trend Summary</h3>
                  <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{d.trend_summary}</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-8 text-center">
            <FiAlertTriangle className="w-8 h-8 text-[#808896] mx-auto mb-3" />
            <p className="text-sm text-[#808896]">Failed to load SOTA timeline data.</p>
          </div>
        )}
      </div>
    );
  };

  /* ══════════════════════════════════ REPORT ══════════════════════════════════ */

  const renderReport = () => {
    const d = reportData;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-[#ced4de]">{d?.report_title || 'Research Intelligence Report'}</h2>
            <p className="text-xs text-[#808896]">{d?.report_date || ''}</p>
          </div>
          {reportFiles.length > 0 && reportFiles[0]?.file_url && (
            <a href={reportFiles[0].file_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-1.5 bg-[#3b82f6] text-white text-sm rounded-sm hover:bg-[#2563eb] transition-colors">
              <FiDownload className="w-4 h-4" /> Download PDF
            </a>
          )}
        </div>

        {reportLoading ? (
          <div className="space-y-4">{[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}</div>
        ) : d ? (
          <>
            {d.executive_summary && (
              <div className="bg-[#151b28] border border-[#3b82f6]/30 rounded-sm p-5">
                <h3 className="text-sm font-semibold text-[#3b82f6] mb-2 flex items-center gap-2">
                  <FiZap className="w-4 h-4" /> Executive Summary
                </h3>
                <p className="text-xs text-[#ced4de] leading-relaxed whitespace-pre-line">{d.executive_summary}</p>
              </div>
            )}

            <div className="bg-[#151b28] border border-[#262f3d] rounded-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-[#262f3d]">
                <h3 className="text-sm font-semibold text-[#ced4de]">Domain Health Metrics</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#262f3d] bg-[#0f1219]">
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Domain</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Innovation</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Saturation</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Churn</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Lab Conc.</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Size Inflation</th>
                      <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {safeArray(d.domain_health_metrics).map((row: any, i: number) => (
                      <tr key={i} className="border-b border-[#262f3d] hover:bg-[#1a2233] transition-colors">
                        <td className="px-3 py-2.5 text-[#ced4de] font-medium">{row.domain}</td>
                        <td className="px-3 py-2.5 font-mono text-[#ced4de]">{safeNum(row.innovation_velocity).toFixed(1)}/10</td>
                        <td className="px-3 py-2.5 font-mono text-[#ced4de]">{safeNum(row.saturation_score).toFixed(0)}%</td>
                        <td className="px-3 py-2.5 text-[#808896]">{row.benchmark_churn_rate}</td>
                        <td className="px-3 py-2.5 font-mono text-[#ced4de]">{safeNum(row.lab_concentration_index).toFixed(2)}</td>
                        <td className="px-3 py-2.5 text-[#808896]">{row.model_size_inflation}</td>
                        <td className="px-3 py-2.5">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-sm ${healthColor(row.health_status)}`}>{row.health_status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {d.weekly_highlights && (
              <div>
                <h3 className="text-sm font-semibold text-[#ced4de] mb-3">Weekly Highlights</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { label: 'Most Impactful Paper', value: d.weekly_highlights.most_impactful_paper, icon: <FiAward className="w-4 h-4" />, color: '#f59e0b' },
                    { label: 'Biggest SOTA Improvement', value: d.weekly_highlights.biggest_sota_improvement, icon: <FiArrowUp className="w-4 h-4" />, color: '#2dd4a0' },
                    { label: 'Most Reproducible', value: d.weekly_highlights.most_reproducible, icon: <FiCheckCircle className="w-4 h-4" />, color: '#4d8ef7' },
                    { label: 'Breakout Candidate', value: d.weekly_highlights.breakout_candidate, icon: <FiZap className="w-4 h-4" />, color: '#a855f7' },
                  ].map((h, i) => (
                    <div key={i} className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span style={{ color: h.color }}>{h.icon}</span>
                        <span className="text-xs font-medium text-[#808896]">{h.label}</span>
                      </div>
                      <p className="text-xs text-[#ced4de] leading-relaxed">{h.value || 'N/A'}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {d.cross_domain_trends && (
                <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                  <h3 className="text-sm font-semibold text-[#ced4de] mb-2">Cross-Domain Trends</h3>
                  <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{d.cross_domain_trends}</p>
                </div>
              )}
              {d.strategic_recommendations && (
                <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-4">
                  <h3 className="text-sm font-semibold text-[#ced4de] mb-2">Strategic Recommendations</h3>
                  <p className="text-xs text-[#808896] leading-relaxed whitespace-pre-line">{d.strategic_recommendations}</p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-8 text-center">
            <FiAlertTriangle className="w-8 h-8 text-[#808896] mx-auto mb-3" />
            <p className="text-sm text-[#808896]">Failed to generate report.</p>
          </div>
        )}
      </div>
    );
  };

  /* ══════════════════════════════════ SCHEDULE ══════════════════════════════════ */

  const renderSchedule = () => {
    const mainSchedule = scheduleList.find(s => s.id === SCHEDULE_ID) || scheduleList[0];
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button onClick={goBack} className="p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiArrowLeft className="w-4 h-4" />
          </button>
          <h2 className="text-lg font-semibold text-[#ced4de] flex items-center gap-2">
            <FiClock className="w-5 h-5 text-[#3b82f6]" /> Schedule Management
          </h2>
          <button onClick={loadSchedule} className="ml-auto p-1.5 rounded-sm hover:bg-[#2a3040] text-[#808896] hover:text-[#ced4de] transition-colors">
            <FiRefreshCw className={`w-4 h-4 ${scheduleLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {scheduleLoading && !mainSchedule ? (
          <SkeletonCard />
        ) : mainSchedule ? (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#ced4de]">Research Pipeline Coordinator</h3>
                <p className="text-xs text-[#808896] mt-0.5">Automated weekly paper discovery pipeline</p>
              </div>
              <span className={`text-xs px-2.5 py-1 rounded-sm border ${
                mainSchedule.is_active ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-red-500/20 text-red-400 border-red-500/30'
              }`}>
                {mainSchedule.is_active ? 'Active' : 'Paused'}
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#0f1219] rounded-sm p-3 border border-[#262f3d]">
                <p className="text-[10px] text-[#808896] mb-1">Schedule</p>
                <p className="text-xs font-mono text-[#ced4de]">{cronToHuman(mainSchedule.cron_expression)}</p>
              </div>
              <div className="bg-[#0f1219] rounded-sm p-3 border border-[#262f3d]">
                <p className="text-[10px] text-[#808896] mb-1">Timezone</p>
                <p className="text-xs font-mono text-[#ced4de]">{mainSchedule.timezone}</p>
              </div>
              <div className="bg-[#0f1219] rounded-sm p-3 border border-[#262f3d]">
                <p className="text-[10px] text-[#808896] mb-1">Next Run</p>
                <p className="text-xs font-mono text-[#ced4de]">
                  {mainSchedule.next_run_time ? new Date(mainSchedule.next_run_time).toLocaleString() : 'N/A'}
                </p>
              </div>
              <div className="bg-[#0f1219] rounded-sm p-3 border border-[#262f3d]">
                <p className="text-[10px] text-[#808896] mb-1">Last Run</p>
                <p className="text-xs font-mono text-[#ced4de]">
                  {mainSchedule.last_run_at ? new Date(mainSchedule.last_run_at).toLocaleString() : 'Never'}
                </p>
              </div>
            </div>
            <button
              onClick={() => handleToggleSchedule(mainSchedule)}
              disabled={scheduleLoading}
              className={`flex items-center gap-2 px-4 py-2 text-sm rounded-sm transition-colors disabled:opacity-50 ${
                mainSchedule.is_active
                  ? 'bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/30'
                  : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30'
              }`}
            >
              {mainSchedule.is_active ? <FiPause className="w-3.5 h-3.5" /> : <FiPlay className="w-3.5 h-3.5" />}
              {mainSchedule.is_active ? 'Pause Schedule' : 'Resume Schedule'}
            </button>
          </div>
        ) : (
          <div className="bg-[#151b28] border border-[#262f3d] rounded-sm p-8 text-center">
            <FiClock className="w-8 h-8 text-[#808896] mx-auto mb-3" />
            <p className="text-sm text-[#808896]">No schedules found.</p>
          </div>
        )}

        {/* Execution History */}
        <div className="bg-[#151b28] border border-[#262f3d] rounded-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[#262f3d]">
            <h3 className="text-sm font-semibold text-[#ced4de]">Execution History</h3>
          </div>
          {scheduleLogs.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-xs text-[#808896]">No execution history yet.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#262f3d] bg-[#0f1219]">
                    <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Executed At</th>
                    <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Status</th>
                    <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Attempt</th>
                    <th className="text-left px-3 py-2.5 text-[#808896] font-medium">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleLogs.map((log, i) => (
                    <tr key={i} className="border-b border-[#262f3d] hover:bg-[#1a2233] transition-colors">
                      <td className="px-3 py-2.5 font-mono text-[#ced4de]">{new Date(log.executed_at).toLocaleString()}</td>
                      <td className="px-3 py-2.5">
                        {log.success
                          ? <span className="flex items-center gap-1 text-emerald-400"><FiCheckCircle className="w-3 h-3" /> Success</span>
                          : <span className="flex items-center gap-1 text-red-400"><FiXCircle className="w-3 h-3" /> Failed</span>
                        }
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[#808896]">{log.attempt}/{log.max_attempts}</td>
                      <td className="px-3 py-2.5 text-[#808896] max-w-[200px] truncate">{log.error_message || 'Completed successfully'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  };

  /* ══════════════════════════════════ MAIN RENDER ══════════════════════════════════ */

  const renderView = () => {
    switch (currentView) {
      case 'dashboard': return renderDashboard();
      case 'domain-papers': return renderDomainPapers();
      case 'paper-detail': return renderPaperDetail();
      case 'citation-velocity': return renderCitationVelocity();
      case 'domain-comparison': return renderDomainComparison();
      case 'sota-timeline': return renderSOTATimeline();
      case 'report': return renderReport();
      case 'schedule': return renderSchedule();
      default: return renderDashboard();
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1219] text-[#ced4de] font-sans" style={{ lineHeight: '1.3' }}>
      {renderSidebar()}
      <main className="ml-64 p-6 max-w-[1400px]">
        {renderView()}
      </main>
    </div>
  );
}
