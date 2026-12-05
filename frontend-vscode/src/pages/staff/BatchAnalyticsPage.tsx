import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Trophy,
  Users,
  TrendingUp,
  Award,
  RefreshCw,
  Search,
  Download,
  ArrowLeft,
  AlertCircle,
  BarChart2,
  CheckCircle2,
  Eye,
  FileText,
  Printer,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import analyticsApi from '../../services/analyticsApi';
import { getResultsExport } from '../../services/api';
import MathRenderer from '../../components/MathRenderer';
import {
  ANALYTIC_TAG_META,
  computeAnalyticTag,
  DensityMode,
  paginateItems,
  PER_PAGE_OPTIONS,
  PerPageOption,
  readDensityPreference,
  saveDensityPreference,
} from '../../utils/analyticTags';
import { BatchAnalyticsPayload, CohortRankingEntry } from '../../types';

export const BATCH_DENSITY_STORAGE_KEY = 'examkraft_batch_analytics_density';

interface ExportedQuestionRow {
  question_id: string | null;
  question_number: number | null;
  section: string;
  content_text: string;
  question_type: string;
  outcome: string;
  marks: number;
  time_spent_seconds: number;
  selected_options?: string[];
  submitted_value?: string;
  answer?: string[];
  analytic_tag?: string;
}

interface ExportedResultRow {
  result_id: string;
  attempt_id: string;
  student_id: string;
  student_name: string;
  student_username: string;
  exam_id: string;
  exam_name: string;
  submitted_at: string | null;
  evaluated_at: string | null;
  total_score: number;
  maximum_score: number;
  penalty: number;
  score_percentage: number;
  passed: boolean | null;
  rank: number | null;
  percentile: number | null;
  questions: ExportedQuestionRow[];
}

interface ResultsExportPayload {
  status?: string;
  scope: 'monthly' | 'student' | 'selected';
  count: number;
  results: ExportedResultRow[];
}

export const BatchAnalyticsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState<boolean>(true);
  const [evaluating, setEvaluating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<BatchAnalyticsPayload | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [density, setDensity] = useState<DensityMode>(() =>
    readDensityPreference(BATCH_DENSITY_STORAGE_KEY)
  );
  const [perPage, setPerPage] = useState<PerPageOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedAttemptIds, setSelectedAttemptIds] = useState<string[]>([]);

  // Export Analytic PDF modal + printable report state
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [exportScope, setExportScope] = useState<'monthly' | 'student' | 'selected'>('monthly');
  const [exportMonth, setExportMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [exportStudentId, setExportStudentId] = useState<string>('');
  const [exportLoading, setExportLoading] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportReport, setExportReport] = useState<ResultsExportPayload | null>(null);

  const loadAnalytics = async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const data = await analyticsApi.getExamResults(id);
      setAnalytics(data);
    } catch (err: any) {
      console.error('Failed to load batch analytics:', err);
      setError(
        err.response?.data?.detail ||
        err.response?.data?.message ||
        'Failed to load cohort analytics.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [id]);

  const handleReEvaluate = async () => {
    if (!id) return;
    try {
      setEvaluating(true);
      await analyticsApi.evaluateExam(id);
      await loadAnalytics();
    } catch (err: any) {
      console.error('Re-evaluation error:', err);
      alert('Failed to re-evaluate cohort: ' + (err.response?.data?.detail || err.message));
    } finally {
      setEvaluating(false);
    }
  };

  const rankings: CohortRankingEntry[] = useMemo(() => {
    return analytics?.rankings || analytics?.summary?.rankings || [];
  }, [analytics]);

  const filteredRankings = useMemo(() => {
    if (!searchQuery.trim()) return rankings;
    const q = searchQuery.toLowerCase();
    return rankings.filter(
      (r) =>
        r.candidate_name?.toLowerCase().includes(q) ||
        r.username?.toLowerCase().includes(q) ||
        r.student?.toLowerCase().includes(q) ||
        r.attempt_id?.toLowerCase().includes(q)
    );
  }, [rankings, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, perPage]);

  useEffect(() => {
    if (!exportStudentId && rankings.length > 0) {
      setExportStudentId(rankings[0].candidate_id || '');
    }
  }, [rankings, exportStudentId]);

  const {
    items: paginatedRankings,
    totalPages,
    safePage,
  } = useMemo(
    () => paginateItems(filteredRankings, currentPage, perPage),
    [filteredRankings, currentPage, perPage]
  );

  const isCompact = density === 'compact';

  const handleDensityChange = (mode: DensityMode) => {
    setDensity(mode);
    saveDensityPreference(BATCH_DENSITY_STORAGE_KEY, mode);
  };

  const toggleAttemptSelection = (attemptId: string) => {
    setSelectedAttemptIds((prev) =>
      prev.includes(attemptId) ? prev.filter((item) => item !== attemptId) : [...prev, attemptId]
    );
  };

  const allVisibleSelected =
    paginatedRankings.length > 0 &&
    paginatedRankings.every((cand) => selectedAttemptIds.includes(cand.attempt_id));

  const toggleSelectAllVisible = () => {
    const visibleIds = paginatedRankings.map((cand) => cand.attempt_id);
    if (allVisibleSelected) {
      setSelectedAttemptIds((prev) => prev.filter((item) => !visibleIds.includes(item)));
    } else {
      setSelectedAttemptIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleOpenExportModal = () => {
    setExportError(null);
    if (selectedAttemptIds.length > 0) {
      setExportScope('selected');
    }
    setExportModalOpen(true);
  };

  const handleGenerateAnalyticPdf = async () => {
    setExportError(null);
    if (exportScope === 'student' && !exportStudentId) {
      setExportError('Please select a student.');
      return;
    }
    if (exportScope === 'selected' && selectedAttemptIds.length === 0) {
      setExportError('Select at least one candidate row from the table first.');
      return;
    }

    try {
      setExportLoading(true);
      const params: {
        scope: 'monthly' | 'student' | 'selected';
        month?: string;
        student_id?: string;
        attempt_ids?: string;
      } = { scope: exportScope };
      if (exportScope === 'monthly') params.month = exportMonth;
      if (exportScope === 'student') params.student_id = exportStudentId;
      if (exportScope === 'selected') params.attempt_ids = selectedAttemptIds.join(',');

      const data = (await getResultsExport(params)) as unknown as ResultsExportPayload;
      setExportReport(data);
      setExportModalOpen(false);
      setTimeout(() => {
        window.print();
      }, 150);
    } catch (err: any) {
      setExportError(
        err.response?.data?.detail || err.message || 'Failed to generate analytic PDF report.'
      );
    } finally {
      setExportLoading(false);
    }
  };

  const summary = analytics?.summary;
  const totalCandidates = summary?.total_candidates ?? rankings.length;
  const avgScore = summary?.average_score ?? 0;
  const highestScore = summary?.highest_score ?? 0;
  const lowestScore = summary?.lowest_score ?? 0;

  // Passing stats
  const passingCount = useMemo(() => {
    return rankings.filter((r) => r.total_score >= 0).length; // or check passing
  }, [rankings]);
  const passingRate = totalCandidates > 0 ? Math.round((passingCount / totalCandidates) * 100) : 0;

  // Top performers
  const topPerformers = useMemo(() => {
    return rankings.slice(0, 3);
  }, [rankings]);

  // Score distribution calculations for visual histogram
  const distributionBins = useMemo(() => {
    if (analytics?.score_distribution && analytics.score_distribution.length > 0) {
      return analytics.score_distribution;
    }
    // Fallback bins
    const bins: Record<string, number> = {};
    rankings.forEach((r) => {
      const bucket = `${Math.floor(r.total_score / 10) * 10}-${Math.floor(r.total_score / 10) * 10 + 9}`;
      bins[bucket] = (bins[bucket] || 0) + 1;
    });
    return Object.entries(bins).map(([total_score, candidates]) => ({
      total_score,
      candidates,
    }));
  }, [analytics, rankings]);

  const maxBinCount = useMemo(() => {
    return Math.max(...distributionBins.map((b) => Number(b.candidates)), 1);
  }, [distributionBins]);

  const handleExportCsv = () => {
    if (!rankings.length) return;
    const headers = ['Rank', 'Candidate Name', 'Username', 'Total Score', 'Maximum Score', 'Penalty', 'Percentile'];
    const rows = rankings.map((r) => [
      r.rank,
      `"${r.candidate_name || r.student || ''}"`,
      `"${r.username || ''}"`,
      r.total_score,
      r.maximum_score,
      r.penalty,
      r.percentile,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `cohort-rankings-${id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div role="status" aria-busy="true" className="space-y-8 pb-16 animate-pulse">
        <span className="sr-only">Compiling Cohort Analytics...</span>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#CBD5E1]">
          <div className="space-y-2">
            <div className="h-7 w-64 bg-slate-200 rounded-md" />
            <div className="h-4 w-48 bg-slate-100 rounded-md" />
          </div>
          <div className="flex gap-3">
            <div className="h-9 w-36 bg-slate-200 rounded-xl" />
            <div className="h-9 w-36 bg-slate-200 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[0, 1, 2, 3, 4].map((idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-[#CBD5E1] p-5 space-y-3">
              <div className="h-4 w-28 bg-slate-100 rounded-md" />
              <div className="h-8 w-16 bg-slate-200 rounded-md" />
              <div className="h-3 w-32 bg-slate-100 rounded-md" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-3xl border border-[#CBD5E1] p-6 h-72" />
          <div className="bg-white rounded-3xl border border-[#CBD5E1] p-6 h-72" />
        </div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-lg border border-[#CBD5E1] p-8 text-center">
          <div className="w-14 h-14 bg-rose-100 text-[#DC2626] rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#0F172A] mb-2">Analytics Unavailable</h2>
          <p className="text-sm text-slate-600 mb-6">{error || 'No evaluation data found for this examination.'}</p>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/admin-portal/exams')}
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-sm transition"
            >
              Back to Exams
            </button>
            <button
              onClick={handleReEvaluate}
              disabled={evaluating}
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-medium text-sm transition"
            >
              {evaluating ? 'Evaluating...' : 'Evaluate Now'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
    <div className={exportReport ? 'no-print space-y-8 pb-16' : 'space-y-8 pb-16'}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#CBD5E1]">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/admin-portal/exams')}
            className="p-2 rounded-xl text-slate-500 hover:text-[#0F172A] hover:bg-slate-100 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-[#0F172A]">Cohort Batch Analytics</h1>
            <p className="text-xs text-slate-500">
              Exam ID: <span className="font-mono text-slate-700">{id}</span> • Evaluated:{' '}
              {summary?.evaluated_at ? new Date(summary.evaluated_at).toLocaleString() : 'Recent'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleReEvaluate}
            disabled={evaluating}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 text-xs font-semibold transition"
          >
            <RefreshCw className={`w-4 h-4 ${evaluating ? 'animate-spin' : ''}`} />
            {evaluating ? 'Recalculating...' : 'Re-Evaluate Cohort'}
          </button>
          <button
            type="button"
            onClick={handleOpenExportModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold shadow-sm transition"
          >
            <FileText className="w-4 h-4" /> Export Analytic PDF
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm transition"
          >
            <Download className="w-4 h-4" /> Export Leaderboard
          </button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Candidates */}
        <div className="bg-white rounded-2xl border border-[#CBD5E1] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Candidates Tested</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-3xl font-extrabold text-[#0F172A]">{totalCandidates}</div>
          <span className="text-xs text-slate-400 mt-1 block">Final submitted attempts</span>
        </div>

        {/* Batch Average */}
        <div className="bg-white rounded-2xl border border-[#CBD5E1] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Cohort Average</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-600">{avgScore}</div>
          <span className="text-xs text-slate-400 mt-1 block">Mean score of cohort</span>
        </div>

        {/* Highest Score */}
        <div className="bg-white rounded-2xl border border-[#CBD5E1] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Highest Score</span>
            <Trophy className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-extrabold text-amber-600">{highestScore}</div>
          <span className="text-xs text-slate-400 mt-1 block">Top candidate score</span>
        </div>

        {/* Lowest Score */}
        <div className="bg-white rounded-2xl border border-[#CBD5E1] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Lowest Score</span>
            <BarChart2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-3xl font-extrabold text-slate-700">{lowestScore}</div>
          <span className="text-xs text-slate-400 mt-1 block">Baseline attempt score</span>
        </div>

        {/* Passing Rate */}
        <div className="bg-white rounded-2xl border border-[#CBD5E1] p-5 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-1">
            <span>Passing Rate</span>
            <CheckCircle2 className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="text-3xl font-extrabold text-cyan-600">{passingRate}%</div>
          <span className="text-xs text-slate-400 mt-1 block">{passingCount} candidates passing</span>
        </div>
      </div>

      {/* Score Distribution & Top Performers Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Score Distribution Histogram */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#CBD5E1] p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Score Distribution Histogram</h2>
              <p className="text-xs text-slate-500">Frequency of candidate net scores across the cohort</p>
            </div>
            <BarChart2 className="w-5 h-5 text-indigo-500" />
          </div>

          {distributionBins.length > 0 ? (
            <div className="h-48 flex items-end gap-3 pt-6 border-b border-[#CBD5E1] pb-2">
              {distributionBins.map((bin, idx) => {
                const count = Number(bin.candidates);
                const heightPct = Math.round((count / maxBinCount) * 100);
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end group">
                    <span className="text-xs font-bold text-slate-700 opacity-0 group-hover:opacity-100 transition-opacity mb-1">
                      {count}
                    </span>
                    <div
                      className="w-full bg-indigo-500 hover:bg-indigo-600 rounded-t-lg transition-all duration-300 min-h-[4px]"
                      style={{ height: `${Math.max(heightPct, 6)}%` }}
                    />
                    <span className="text-[10px] text-slate-500 mt-2 rotate-[-45deg] origin-top-left font-mono">
                      {bin.total_score}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="h-48 flex flex-col items-center justify-center border border-dashed border-[#CBD5E1] rounded-2xl bg-slate-50/70 text-center px-4">
              <BarChart2 className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-xs font-semibold text-slate-600">No score distribution data yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Histogram bars appear once candidates submit and are evaluated.
              </p>
            </div>
          )}
        </div>

        {/* Top Performers Podium */}
        <div className="bg-white rounded-3xl border border-[#CBD5E1] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#0F172A]">Top Performers</h2>
              <Award className="w-5 h-5 text-amber-500" />
            </div>

            {topPerformers.length > 0 ? (
              <div className="space-y-3">
                {topPerformers.map((cand, idx) => (
                  <div
                    key={cand.attempt_id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-[#CBD5E1]"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                          idx === 0
                            ? 'bg-amber-400 text-white'
                            : idx === 1
                            ? 'bg-slate-300 text-[#0F172A]'
                            : 'bg-amber-700/60 text-white'
                        }`}
                      >
                        #{cand.rank}
                      </span>
                      <div>
                        <h4 className="font-bold text-[#0F172A] text-xs">
                          {cand.candidate_name || cand.student || cand.username}
                        </h4>
                        <span className="text-[10px] text-slate-400 font-mono">@{cand.username}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-extrabold text-sm text-indigo-600">{cand.total_score} pts</span>
                      <span className="block text-[10px] text-emerald-600 font-semibold">
                        {cand.percentile?.toFixed(2)}%ile
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 text-center border border-dashed border-[#CBD5E1] rounded-2xl bg-slate-50/70 px-4">
                <Trophy className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-600">No ranked attempts yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Top 3 performers will be highlighted after evaluation.
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-400 text-center">
            Rankings determined with standard tie-break order
          </div>
        </div>
      </div>

      {/* Cohort Leaderboard Table */}
      <div className="bg-white rounded-3xl border border-[#CBD5E1] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#CBD5E1] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Cohort Leaderboard</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic rankings with section breakdown, penalties, and percentile scores
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {selectedAttemptIds.length > 0 && (
              <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#2563EB]/30 text-xs font-semibold text-[#2563EB]">
                <span>{selectedAttemptIds.length} selected</span>
                <button
                  type="button"
                  onClick={() => setSelectedAttemptIds([])}
                  className="text-slate-500 hover:text-[#0F172A]"
                  aria-label="Clear selected rows"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Density Toggle */}
            <div
              className="inline-flex items-center bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg p-0.5 text-xs"
              role="group"
              aria-label="Table density"
            >
              <button
                type="button"
                onClick={() => handleDensityChange('compact')}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  density === 'compact'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Compact
              </button>
              <button
                type="button"
                onClick={() => handleDensityChange('relaxed')}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  density === 'relaxed'
                    ? 'bg-[#0F172A] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Relaxed
              </button>
            </div>

            {/* Per-Page Selector */}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
              <span>Rows:</span>
              <select
                aria-label="Rows per page"
                value={perPage}
                onChange={(e) => setPerPage(Number(e.target.value) as PerPageOption)}
                className="px-2 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              >
                {PER_PAGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search candidate name or username..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-[#CBD5E1] focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[#CBD5E1] text-slate-500 font-semibold uppercase tracking-wider">
              <tr>
                <th className={isCompact ? 'py-2 px-3 w-10' : 'py-3.5 px-4 w-10'}>
                  <input
                    type="checkbox"
                    aria-label="Select all visible candidates"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                  />
                </th>
                <th className={isCompact ? 'py-2 px-3' : 'py-3.5 px-6'}>Rank</th>
                <th className={isCompact ? 'py-2 px-3' : 'py-3.5 px-6'}>Candidate</th>
                <th className={isCompact ? 'py-2 px-3' : 'py-3.5 px-6'}>Net Score</th>
                <th className={isCompact ? 'py-2 px-3' : 'py-3.5 px-6'}>Penalty</th>
                <th className={isCompact ? 'py-2 px-3' : 'py-3.5 px-6'}>Correct / Incorrect</th>
                <th className={isCompact ? 'py-2 px-3' : 'py-3.5 px-6'}>Percentile</th>
                <th className={`${isCompact ? 'py-2 px-3' : 'py-3.5 px-6'} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRankings.length > 0 ? (
                paginatedRankings.map((cand) => {
                  const isChecked = selectedAttemptIds.includes(cand.attempt_id);
                  const cellPad = isCompact ? 'py-2 px-3' : 'py-4 px-6';
                  return (
                  <tr
                    key={cand.attempt_id}
                    className={`hover:bg-slate-50/80 transition ${isChecked ? 'bg-[#EFF6FF]/60' : ''}`}
                  >
                    <td className={isCompact ? 'py-2 px-3' : 'py-4 px-4'}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${cand.candidate_name || cand.username}`}
                        checked={isChecked}
                        onChange={() => toggleAttemptSelection(cand.attempt_id)}
                        className="rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                      />
                    </td>
                    <td className={`${cellPad} font-bold text-[#0F172A]`}>
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                          cand.rank === 1
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : cand.rank === 2
                            ? 'bg-slate-100 text-slate-700 border border-slate-300'
                            : cand.rank === 3
                            ? 'bg-orange-100 text-orange-800 border border-orange-300'
                            : 'text-slate-600'
                        }`}
                      >
                        {cand.rank}
                      </span>
                    </td>
                    <td className={cellPad}>
                      <div className="font-bold text-[#0F172A]">
                        {cand.candidate_name || cand.student || cand.username}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono">@{cand.username}</div>
                    </td>
                    <td className={cellPad}>
                      <span className="font-extrabold text-sm text-[#0F172A]">{cand.total_score}</span>
                      <span className="text-slate-400 font-normal"> / {cand.maximum_score}</span>
                    </td>
                    <td className={cellPad}>
                      {cand.penalty > 0 ? (
                        <span className="text-[#DC2626] font-semibold">-{cand.penalty} pts</span>
                      ) : (
                        <span className="text-slate-400">0 pts</span>
                      )}
                    </td>
                    <td className={cellPad}>
                      <span className="text-emerald-600 font-semibold">{cand.total_correct}</span> /{' '}
                      <span className="text-[#DC2626] font-semibold">{cand.total_incorrect}</span>
                    </td>
                    <td className={cellPad}>
                      <span className="px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                        {cand.percentile?.toFixed(3)}%
                      </span>
                    </td>
                    <td className={`${cellPad} text-right`}>
                      <button
                        onClick={() => navigate(`/admin-portal/attempts/${cand.attempt_id}/report`)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition"
                        title="View Detailed Student Report"
                      >
                        <Eye className="w-3.5 h-3.5" /> View Report
                      </button>
                    </td>
                  </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No candidates found matching the query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-6 py-3.5 border-t border-[#CBD5E1] bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
          <span>
            Showing {filteredRankings.length === 0 ? 0 : (safePage - 1) * perPage + 1}–
            {Math.min(safePage * perPage, filteredRankings.length)} of {filteredRankings.length} candidates
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white font-semibold text-[#0F172A] hover:bg-slate-100 disabled:opacity-40 transition"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Previous
            </button>
            <span className="font-mono font-semibold px-2">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white font-semibold text-[#0F172A] hover:bg-slate-100 disabled:opacity-40 transition"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>

    {/* Export Analytic PDF Scope Modal */}
    {exportModalOpen && (
      <div
        className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-analytic-pdf-title"
      >
        <div className="bg-white rounded-2xl border border-[#CBD5E1] shadow-xl max-w-md w-full p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 id="export-analytic-pdf-title" className="text-lg font-bold text-[#0F172A]">
                Export Analytic PDF
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Generate a printable Auto-LaTeX report with analytic color bands.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#CBD5E1] cursor-pointer hover:bg-slate-50">
              <input
                type="radio"
                name="exportScope"
                checked={exportScope === 'monthly'}
                onChange={() => setExportScope('monthly')}
                className="mt-0.5 text-[#2563EB]"
              />
              <div className="flex-1">
                <div className="text-sm font-semibold text-[#0F172A]">Monthly Summary</div>
                <div className="text-xs text-slate-500 mb-2">All evaluated results for a selected month</div>
                {exportScope === 'monthly' && (
                  <input
                    type="month"
                    aria-label="Select month"
                    value={exportMonth}
                    onChange={(e) => setExportMonth(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A]"
                  />
                )}
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#CBD5E1] cursor-pointer hover:bg-slate-50">
              <input
                type="radio"
                name="exportScope"
                checked={exportScope === 'student'}
                onChange={() => setExportScope('student')}
                className="mt-0.5 text-[#2563EB]"
              />
              <div className="flex-1">
                <div className="text-sm font-semibold text-[#0F172A]">Single Student Full Result</div>
                <div className="text-xs text-slate-500 mb-2">Complete question-by-question analytic breakdown</div>
                {exportScope === 'student' && (
                  <select
                    aria-label="Select student"
                    value={exportStudentId}
                    onChange={(e) => setExportStudentId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs text-[#0F172A] bg-white"
                  >
                    {rankings.map((r) => (
                      <option key={r.attempt_id} value={r.candidate_id}>
                        {r.candidate_name || r.student || r.username} (@{r.username})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-[#CBD5E1] cursor-pointer hover:bg-slate-50">
              <input
                type="radio"
                name="exportScope"
                checked={exportScope === 'selected'}
                onChange={() => setExportScope('selected')}
                className="mt-0.5 text-[#2563EB]"
              />
              <div className="flex-1">
                <div className="text-sm font-semibold text-[#0F172A]">
                  Selected Students Batch ({selectedAttemptIds.length})
                </div>
                <div className="text-xs text-slate-500">
                  Uses the candidate attempts checked in the leaderboard table
                </div>
              </div>
            </label>
          </div>

          {exportError && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626] font-medium">
              {exportError}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={exportLoading}
              onClick={handleGenerateAnalyticPdf}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              {exportLoading ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </div>
      </div>
    )}

    {/* Dedicated Printable Auto-LaTeX Analytic Report Overlay */}
    {exportReport && (
      <div
        className="fixed inset-0 z-50 bg-white overflow-y-auto p-6 sm:p-10"
        data-testid="analytic-pdf-report"
      >
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Toolbar (hidden when printing) */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#CBD5E1]">
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Auto-LaTeX Analytic Report Preview</h2>
              <p className="text-xs text-slate-500">
                Scope: <span className="font-mono font-semibold uppercase">{exportReport.scope}</span> •{' '}
                {exportReport.count} result(s)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                <Printer className="w-3.5 h-3.5" /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setExportReport(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-100 text-xs font-semibold text-[#0F172A]"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
            </div>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-[#0F172A]">Analytic Bands:</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold border bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30">
              Strong (#16A34A)
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold border bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30">
              Trap (#DC2626)
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold border bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30">
              Slow (#D97706)
            </span>
          </div>

          {exportReport.results.length === 0 ? (
            <div className="p-8 rounded-xl border border-[#CBD5E1] text-center text-sm text-slate-500">
              No evaluated results found for the selected export scope.
            </div>
          ) : (
            exportReport.results.map((row, rIdx) => (
              <section
                key={row.result_id}
                className={`border border-[#CBD5E1] rounded-xl p-6 space-y-4 bg-white ${
                  rIdx > 0 ? 'print-page-break' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#CBD5E1] pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#0F172A]">{row.exam_name}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Candidate: <span className="font-semibold text-[#0F172A]">{row.student_name}</span>{' '}
                      <span className="font-mono text-slate-500">(@{row.student_username})</span>
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs space-y-0.5">
                    <div className="text-base font-extrabold text-[#0F172A]">
                      {row.total_score} / {row.maximum_score} ({row.score_percentage.toFixed(2)}%)
                    </div>
                    <div className="text-slate-500">
                      Rank: {row.rank ?? 'N/A'} • Percentile:{' '}
                      {row.percentile !== null ? `${row.percentile.toFixed(2)}%` : 'N/A'}
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {row.questions.map((q, qIdx) => {
                    const tag = computeAnalyticTag(q);
                    const meta = ANALYTIC_TAG_META[tag];
                    return (
                      <div
                        key={q.question_id || qIdx}
                        className={`print-break-inside-avoid rounded-lg border border-[#CBD5E1] p-4 bg-[#F8FAFC] ${meta.borderClass}`}
                        style={{ borderLeftColor: meta.hex }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#0F172A]">
                              Q{q.question_number ?? qIdx + 1}
                            </span>
                            <span className="text-slate-500">{q.section}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div className="font-mono font-semibold text-slate-700">
                            {q.outcome} • {q.marks >= 0 ? `+${q.marks}` : q.marks} marks •{' '}
                            {q.time_spent_seconds}s
                          </div>
                        </div>
                        <div className="text-sm text-[#0F172A]">
                          <MathRenderer content={q.content_text || `Question ${qIdx + 1}`} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    )}
    </>
  );
};

export default BatchAnalyticsPage;
