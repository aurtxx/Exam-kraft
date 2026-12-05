import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Trophy,
  Award,
  CheckCircle2,
  XCircle,
  AlertCircle,
  HelpCircle,
  Clock,
  ArrowLeft,
  Download,
  BarChart3,
  MinusCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import analyticsApi from '../../services/analyticsApi';
import { useAuth } from '../../context/AuthContext';
import { homeForRole } from '../../components/layout/ProtectedRoutes';
import { ExamReportPayload, QuestionReviewItem, ReviewOutcome } from '../../types';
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

export const REPORT_DENSITY_STORAGE_KEY = 'examkraft_student_report_density';

export const ExamResultReportPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const dashboardPath = user ? homeForRole(user.role) : '/login';

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reportData, setReportData] = useState<ExamReportPayload | null>(null);

  // Filters for questions pane
  const [selectedSection, setSelectedSection] = useState<string>('ALL');
  const [selectedOutcome, setSelectedOutcome] = useState<string>('ALL');
  const [density, setDensity] = useState<DensityMode>(() =>
    readDensityPreference(REPORT_DENSITY_STORAGE_KEY)
  );
  const [perPage, setPerPage] = useState<PerPageOption>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    if (!id) {
      setError('Attempt ID is missing.');
      setLoading(false);
      return;
    }

    const fetchReport = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await analyticsApi.getAttemptReport(id);
        setReportData(data);
      } catch (err: any) {
        console.error('Failed to load exam report:', err);
        setError(
          err.response?.data?.detail ||
          err.response?.data?.message ||
          'Failed to load examination report. The results may still be evaluating or withheld.'
        );
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [id]);

  const report = reportData?.report;
  const sections = reportData?.sections || [];
  const reviews: QuestionReviewItem[] = useMemo(() => {
    if (reportData?.reviews && reportData.reviews.length > 0) {
      return reportData.reviews;
    }
    // Fallback: extract reviews from sections
    const items: QuestionReviewItem[] = [];
    sections.forEach((sec) => {
      if (sec.reviews) {
        sec.reviews.forEach((r) => items.push({ ...r, section: sec.title }));
      }
    });
    return items;
  }, [reportData, sections]);

  // Unique sections list
  const sectionTitles = useMemo(() => {
    const titles = new Set<string>();
    reviews.forEach((r) => {
      if (r.section) titles.add(r.section);
    });
    return Array.from(titles);
  }, [reviews]);

  // Filtered reviews
  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (selectedSection !== 'ALL' && r.section !== selectedSection) {
        return false;
      }
      if (selectedOutcome !== 'ALL' && r.outcome !== selectedOutcome) {
        return false;
      }
      return true;
    });
  }, [reviews, selectedSection, selectedOutcome]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedSection, selectedOutcome, perPage]);

  const {
    items: paginatedReviews,
    totalPages,
    safePage,
  } = useMemo(
    () => paginateItems(filteredReviews, currentPage, perPage),
    [filteredReviews, currentPage, perPage]
  );

  const isCompact = density === 'compact';

  const handleDensityChange = (mode: DensityMode) => {
    setDensity(mode);
    saveDensityPreference(REPORT_DENSITY_STORAGE_KEY, mode);
  };

  const handleDownloadCsv = async () => {
    if (!reportData?.result?.id) return;
    try {
      const blob = await analyticsApi.downloadScorecardCsv(reportData.result.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Scorecard-${reportData.exam_name || 'Exam'}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error('Failed to download CSV:', err);
    }
  };

  const getOutcomeBadge = (outcome: ReviewOutcome) => {
    switch (outcome) {
      case 'CORRECT':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/30">
            <CheckCircle2 className="w-3.5 h-3.5" /> Correct
          </span>
        );
      case 'PARTIAL':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#D97706]/10 text-[#D97706] border border-[#D97706]/30">
            <Sparkles className="w-3.5 h-3.5" /> Partial Credit
          </span>
        );
      case 'INCORRECT':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#DC2626]/10 text-[#DC2626] border border-[#DC2626]/30">
            <XCircle className="w-3.5 h-3.5" /> Incorrect
          </span>
        );
      case 'CANCELLED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#7C3AED]/10 text-[#7C3AED] border border-[#7C3AED]/30">
            <Award className="w-3.5 h-3.5" /> Cancelled (Bonus)
          </span>
        );
      case 'UNANSWERED':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E2E8F0] text-[#475569] border border-[#CBD5E1]">
            <MinusCircle className="w-3.5 h-3.5" /> Unattempted
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex flex-col items-center justify-center p-6 font-sans">
        <div className="w-12 h-12 border-4 border-[#2563EB] border-t-transparent rounded-full animate-spin mb-4" />
        <h2 className="text-xl font-bold text-[#0F172A]">Generating Performance Report...</h2>
        <p className="text-sm text-[#475569] mt-1">Evaluating marking scheme, calculating cohort percentiles and rankings.</p>
      </div>
    );
  }

  if (error || !reportData || !report) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex flex-col items-center justify-center p-6 font-sans">
        <div className="max-w-md w-full bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-8 text-center">
          <div className="w-14 h-14 bg-[#DC2626]/10 text-[#DC2626] rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-[#0F172A] mb-2">Report Not Available</h2>
          <p className="text-sm text-[#475569] mb-6">{error || 'Unable to retrieve exam evaluation.'}</p>
          <button
            onClick={() => navigate(dashboardPath)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-medium text-sm transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const isPassed = report.passed ?? (report.score_percentage >= 40);

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-[#0F172A] pb-16 font-sans">
      {/* Top Command Bar */}
      <header className="bg-[#0F172A] text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(dashboardPath))}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition"
              title="Go back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white leading-tight truncate">
                {reportData.exam_name || 'Examination Performance Report'}
              </h1>
              <p className="text-xs text-slate-300 truncate">
                Candidate: <span className="font-semibold text-white">{report.candidate_name || 'Student'}</span> • <span className="font-mono">Attempt #{report.attempt_id.slice(0, 8)}</span>
              </p>
            </div>
          </div>

          <div className="no-print flex items-center gap-2.5 flex-shrink-0">
            {reportData.result?.id && (
              <button
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition"
              >
                <Download className="w-4 h-4" /> Export CSV
              </button>
            )}
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold transition"
            >
              Print Report
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {/* Candidate Scorecard 3-Metric Result Hero + Outcome */}
        <section className="bg-[#0F172A] text-white rounded-xl border border-slate-800 p-6 sm:p-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            {/* Total Score */}
            <div className="bg-slate-800/70 rounded-xl p-5 border border-slate-700">
              <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-1">
                Total Score
              </span>
              <div className="flex items-baseline gap-2 font-mono tabular-nums">
                <span className="text-4xl font-extrabold text-white">
                  {report.total_score}
                </span>
                <span className="text-lg text-slate-300 font-medium">
                  / {report.maximum_score}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-300">Score Percentage:</span>
                <span className="font-mono font-bold text-[#4ADE80] text-sm">
                  {report.score_percentage.toFixed(2)}%
                </span>
              </div>
            </div>

            {/* Percentile */}
            <div className="bg-slate-800/70 rounded-xl p-5 border border-slate-700">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Percentile
                </span>
                <BarChart3 className="w-5 h-5 text-[#60A5FA]" />
              </div>
              <div className="text-4xl font-extrabold font-mono tabular-nums text-[#60A5FA]">
                {report.percentile !== null && report.percentile !== undefined
                  ? `${report.percentile.toFixed(3)}%`
                  : 'N/A'}
              </div>
              <p className="mt-3 text-xs text-slate-300">
                Better than or equal to cohort
              </p>
            </div>

            {/* Cohort Rank */}
            <div className="bg-slate-800/70 rounded-xl p-5 border border-slate-700">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Cohort Rank
                </span>
                <Trophy className="w-5 h-5 text-[#FBBF24]" />
              </div>
              <div className="text-4xl font-extrabold font-mono tabular-nums text-[#FBBF24]">
                {report.rank !== null && report.rank !== undefined ? `#${report.rank}` : 'N/A'}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs">
                {isPassed ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#16A34A]/20 text-[#4ADE80] border border-[#16A34A]/40">
                    <CheckCircle2 className="w-3.5 h-3.5" /> PASSED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DC2626]/20 text-[#FCA5A5] border border-[#DC2626]/40">
                    <XCircle className="w-3.5 h-3.5" /> NEEDS REVIEW
                  </span>
                )}
                <span className="font-mono font-semibold text-[#FCA5A5]">-{report.penalty} pts</span>
              </div>
            </div>
          </div>

          {/* Quick Metrics Strip */}
          <div className="mt-6 pt-6 border-t border-slate-800 grid grid-cols-3 gap-4 text-center">
            <div className="bg-slate-800/50 rounded-lg py-2.5 px-3 border border-slate-700/60">
              <span className="text-xs text-slate-300 block">Correct Answers</span>
              <span className="text-lg font-mono font-bold text-[#4ADE80]">{report.total_correct}</span>
            </div>
            <div className="bg-slate-800/50 rounded-lg py-2.5 px-3 border border-slate-700/60">
              <span className="text-xs text-slate-300 block">Incorrect Answers</span>
              <span className="text-lg font-mono font-bold text-[#FCA5A5]">{report.total_incorrect}</span>
            </div>
            <div className="bg-slate-800/50 rounded-lg py-2.5 px-3 border border-slate-700/60">
              <span className="text-xs text-slate-300 block">Unattempted</span>
              <span className="text-lg font-mono font-bold text-slate-200">{report.total_unanswered}</span>
            </div>
          </div>

          {/* Pagination Footer */}
          {filteredReviews.length > 0 && (
            <div className="no-print mt-6 pt-4 border-t border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#475569]">
              <span>
                Showing {(safePage - 1) * perPage + 1}–
                {Math.min(safePage * perPage, filteredReviews.length)} of {filteredReviews.length} questions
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
          )}
        </section>

        {/* Section-wise Performance Cards */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#2563EB]" />
              Section Breakdown & Accuracy
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sections.length > 0 ? (
              sections.map((sec, idx) => {
                const secScore = Number(sec.score);
                const secMax = Number(sec.maximum_score);
                const pct = secMax > 0 ? Math.round((secScore / secMax) * 100) : 0;
                return (
                  <div
                    key={sec.title || idx}
                    className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-5"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-bold text-[#0F172A] text-base">{sec.title}</h3>
                      <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/30">
                        Section #{sec.order}
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-2xl font-mono font-extrabold text-[#0F172A]">
                        {secScore} <span className="text-sm font-normal text-[#475569]">/ {secMax}</span>
                      </span>
                      <span className={`text-sm font-mono font-bold ${pct >= 50 ? 'text-[#16A34A]' : 'text-[#D97706]'}`}>
                        {pct}% Accuracy
                      </span>
                    </div>

                    <div className="w-full bg-[#E2E8F0] rounded-full h-2.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          pct >= 70 ? 'bg-[#16A34A]' : pct >= 40 ? 'bg-[#2563EB]' : 'bg-[#DC2626]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-8 text-center text-[#475569]">
                No section details configured for this examination.
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          {filteredReviews.length > 0 && (
            <div className="no-print mt-6 pt-4 border-t border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#475569]">
              <span>
                Showing {(safePage - 1) * perPage + 1}–
                {Math.min(safePage * perPage, filteredReviews.length)} of {filteredReviews.length} questions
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
          )}
        </section>

        {/* Detailed Question Review Pane */}
        <section className="bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-[#CBD5E1]">
            <div>
              <h2 className="text-xl font-bold text-[#0F172A]">Question-by-Question Review</h2>
              <p className="text-xs text-[#475569] mt-1">
                Showing {filteredReviews.length} of {reviews.length} total questions
              </p>
            </div>

            {/* Filter, Density & Pagination Controls */}
            <div className="no-print flex flex-wrap items-center gap-3">
              {/* Density Toggle */}
              <div
                className="inline-flex items-center bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg p-0.5 text-xs"
                role="group"
                aria-label="Question breakdown density"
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
              <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] font-medium">
                <span>Per page:</span>
                <select
                  aria-label="Questions per page"
                  value={perPage}
                  onChange={(e) => setPerPage(Number(e.target.value) as PerPageOption)}
                  className="px-2 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                >
                  {PER_PAGE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              {/* Section Filter */}
              {sectionTitles.length > 1 && (
                <div className="flex items-center gap-1.5 bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg p-1 text-xs">
                  <button
                    onClick={() => setSelectedSection('ALL')}
                    className={`px-3 py-1.5 rounded-md font-medium transition ${
                      selectedSection === 'ALL'
                        ? 'bg-[#2563EB] text-white font-semibold'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    All Sections
                  </button>
                  {sectionTitles.map((title) => (
                    <button
                      key={title}
                      onClick={() => setSelectedSection(title)}
                      className={`px-3 py-1.5 rounded-md font-medium transition ${
                        selectedSection === title
                          ? 'bg-[#2563EB] text-white font-semibold'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {title}
                    </button>
                  ))}
                </div>
              )}

              {/* Outcome Filter */}
              <div className="flex items-center gap-1.5 bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg p-1 text-xs">
                {(['ALL', 'CORRECT', 'PARTIAL', 'INCORRECT', 'UNANSWERED'] as const).map((outc) => (
                  <button
                    key={outc}
                    onClick={() => setSelectedOutcome(outc)}
                    className={`px-2.5 py-1.5 rounded-md font-medium transition ${
                      selectedOutcome === outc
                        ? 'bg-[#0F172A] text-white font-semibold'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {outc === 'ALL' ? 'All Outcomes' : outc.charAt(0) + outc.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Analytic Color Bands Legend */}
          <div className="flex flex-wrap items-center gap-2.5 pt-4 text-xs">
            <span className="font-semibold text-[#475569]">Analytic Bands:</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold border bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/30">
              Strong
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold border bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30">
              Trap
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full font-semibold border bg-[#D97706]/10 text-[#D97706] border-[#D97706]/30">
              Slow
            </span>
          </div>

          {/* Question List */}
          <div className={isCompact ? 'mt-4 space-y-3' : 'mt-6 space-y-5'}>
            {paginatedReviews.length > 0 ? (
              paginatedReviews.map((rev, index) => {
                const globalIndex = (safePage - 1) * perPage + index;
                const marksAwarded = Number(rev.marks_awarded ?? rev.marks ?? 0);
                const isPositive = marksAwarded > 0;
                const isNegative = marksAwarded < 0;
                const analyticTag = computeAnalyticTag(rev);
                const tagMeta = ANALYTIC_TAG_META[analyticTag];

                return (
                  <div
                    key={rev.question_id || globalIndex}
                    className={`print-break-inside-avoid rounded-xl border border-[#CBD5E1] bg-white ${tagMeta.borderClass} ${
                      isCompact ? 'p-3.5' : 'p-5'
                    }`}
                    style={{ borderLeftColor: tagMeta.hex }}
                  >
                    <div className={`flex flex-wrap items-start justify-between gap-3 ${isCompact ? 'mb-2' : 'mb-3'}`}>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] text-[#0F172A] font-mono font-bold text-xs flex items-center justify-center">
                          {globalIndex + 1}
                        </span>
                        {getOutcomeBadge(rev.outcome)}
                        {analyticTag !== 'neutral' && (
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tagMeta.badgeClass}`}
                          >
                            {tagMeta.label}
                          </span>
                        )}
                        {rev.section && (
                          <span className="text-xs text-[#475569] font-medium">
                            • Section: {rev.section}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <div
                          className={`font-mono font-bold px-2.5 py-1 rounded-lg ${
                            isPositive
                              ? 'bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/30'
                              : isNegative
                              ? 'bg-[#DC2626]/10 text-[#DC2626] border border-[#DC2626]/30'
                              : 'bg-[#F8FAFC] text-[#475569] border border-[#CBD5E1]'
                          }`}
                        >
                          {isPositive ? `+${marksAwarded.toFixed(2)}` : marksAwarded.toFixed(2)} marks
                        </div>
                        {rev.time_spent_seconds !== undefined && (
                          <span className="flex items-center gap-1 text-[#475569] font-mono">
                            <Clock className="w-3.5 h-3.5" /> {rev.time_spent_seconds}s
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Question Content */}
                    <div
                      className={`bg-[#F8FAFC] rounded-xl border border-[#CBD5E1] text-sm font-medium text-[#0F172A] ${
                        isCompact ? 'p-3 mb-2.5' : 'p-4 sm:p-5 mb-4'
                      }`}
                    >
                      <MathRenderer content={rev.question_text || rev.content_text || `Question ${globalIndex + 1}`} />
                    </div>

                    {/* Choices / Responses Comparison */}
                    <div className="space-y-2 mb-4">
                      {rev.selected_options && rev.selected_options.length > 0 && (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#475569]">Your Chosen Option(s):</span>
                          <span className="px-2 py-0.5 rounded font-mono font-bold bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/30">
                            {rev.selected_options.join(', ')}
                          </span>
                        </div>
                      )}

                      {rev.submitted_value && (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#475569]">Your Submitted Value:</span>
                          <span className="px-2 py-0.5 rounded font-mono font-bold bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/30">
                            {rev.submitted_value}
                          </span>
                        </div>
                      )}

                      {/* Correct Answer (if revealed under policy) */}
                      {rev.answer && rev.answer.length > 0 ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-semibold text-[#16A34A]">Authoritative Answer:</span>
                          <span className="px-2 py-0.5 rounded font-mono font-bold bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/30">
                            {rev.answer.join(', ')}
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs text-[#475569] italic">
                          Detailed answers and explanations are protected by examination reveal policy.
                        </div>
                      )}
                    </div>

                    {/* Explanation */}
                    {rev.explanation && (
                      <div className="bg-[#EFF6FF] rounded-xl p-4 border border-[#2563EB]/25 text-xs">
                        <div className="font-bold text-[#0F172A] mb-1 flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-[#2563EB]" /> Solution & Explanation:
                        </div>
                        <div className="text-[#0F172A]/85">
                          <MathRenderer content={rev.explanation} />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-[#475569]">
                No questions match the selected filter criteria.
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          {filteredReviews.length > 0 && (
            <div className="no-print mt-6 pt-4 border-t border-[#CBD5E1] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#475569]">
              <span>
                Showing {(safePage - 1) * perPage + 1}–
                {Math.min(safePage * perPage, filteredReviews.length)} of {filteredReviews.length} questions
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
          )}
        </section>
      </main>
    </div>
  );
};

export default ExamResultReportPage;
