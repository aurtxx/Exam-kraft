import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle,
  BarChart3,
  Layers,
  Building2,
  UserCheck,
  Users,
  Bell,
  BookOpen,
  Activity,
  ArrowRight,
  Database,
  Server,
  RefreshCw,
  Trash2,
  FileText,
  BrainCircuit,
  Download,
  Copy,
  Check,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import apiClient, { apiService, getMindChunk } from '../../services/api';

interface MindChunkPayload {
  generated_at?: string;
  summary?: {
    organization_name?: string;
    total_exams?: number;
    total_attempts?: number;
    evaluated_results?: number;
    questions_analyzed?: number;
    stalled_attempts_count?: number;
    question_anomalies_count?: number;
    anomalies_count?: number;
  };
  anomalies?: Array<Record<string, unknown>>;
  system_health?: {
    db_ok?: boolean;
    redis_ok?: boolean;
    vault_initialized?: boolean;
  };
  agent_instructions?: string[];
  markdown_prompt?: string;
}

interface SystemStatus {
  db_engine: string;
  db_ok: boolean;
  cache_backend: string;
  redis_ok: boolean;
}

interface QuickLinkItem {
  title: string;
  description: string;
  to: string;
  icon: React.ReactNode;
  colorClass: string;
}

const ADMIN_QUICK_LINKS: QuickLinkItem[] = [
  {
    title: 'Examinations',
    description: 'Create, schedule, publish, and monitor CBT exam sessions.',
    to: '/admin-portal/exams',
    icon: <CheckCircle size={20} />,
    colorClass: 'bg-blue-50 text-primary-600',
  },
  {
    title: 'Results & Reports',
    description: 'Review candidate scores, rank lists, and batch analytics.',
    to: '/admin-portal/reports',
    icon: <BarChart3 size={20} />,
    colorClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    title: 'Batches',
    description: 'Organize student cohorts and assign exam schedules.',
    to: '/admin-portal/batches',
    icon: <Layers size={20} />,
    colorClass: 'bg-indigo-50 text-indigo-600',
  },
  {
    title: 'Centers',
    description: 'Manage examination centers, rooms, and capacity.',
    to: '/admin-portal/centers',
    icon: <Building2 size={20} />,
    colorClass: 'bg-amber-50 text-amber-600',
  },
  {
    title: 'Faculty',
    description: 'Manage teacher accounts and subject-matter permissions.',
    to: '/admin-portal/faculty',
    icon: <UserCheck size={20} />,
    colorClass: 'bg-purple-50 text-purple-600',
  },
  {
    title: 'Students',
    description: 'Enroll candidates, manage rosters, and reset credentials.',
    to: '/admin-portal/students',
    icon: <Users size={20} />,
    colorClass: 'bg-cyan-50 text-cyan-600',
  },
  {
    title: 'Notices',
    description: 'Broadcast announcements to batches, centers, or staff.',
    to: '/admin-portal/notices',
    icon: <Bell size={20} />,
    colorClass: 'bg-rose-50 text-rose-600',
  },
  {
    title: 'Question Bank',
    description: 'Inspect curated question papers and answer keys.',
    to: '/admin-portal/question-bank',
    icon: <BookOpen size={20} />,
    colorClass: 'bg-slate-100 text-slate-700',
  },
];

export const AdminDashboard: React.FC = () => {
  const { user, organization } = useAuth();
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [flushing, setFlushing] = useState<boolean>(false);
  const [flushMessage, setFlushMessage] = useState<string | null>(null);
  const [mindChunk, setMindChunk] = useState<MindChunkPayload | null>(null);
  const [mindLoading, setMindLoading] = useState<boolean>(true);
  const [mindError, setMindError] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [kpis, setKpis] = useState<{
    activeExams: number | null;
    students: number | null;
    papers: number | null;
    centers: number | null;
  }>({ activeExams: null, students: null, papers: null, centers: null });

  const fetchSystemStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      const res = await apiClient.get<SystemStatus>('/core/system-status/');
      setSystemStatus(res.data);
    } catch {
      setStatusError('Unable to fetch system status.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const fetchMindChunk = useCallback(async () => {
    setMindLoading(true);
    setMindError(null);
    try {
      const data = (await getMindChunk()) as MindChunkPayload;
      setMindChunk(data);
    } catch {
      setMindError('Unable to load Mind Chunk diagnostics.');
    } finally {
      setMindLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSystemStatus();
    fetchMindChunk();
    let cancelled = false;
    Promise.allSettled([
      apiService.getExaminations(),
      apiService.getStudents({ page_size: 1 }),
      apiService.getQuestionBanks(),
      apiService.getCenters(),
    ]).then(([examsRes, studentsRes, papersRes, centersRes]) => {
      if (cancelled) return;
      const activeExams =
        examsRes.status === 'fulfilled'
          ? examsRes.value.filter((e) => e.status === 'PUBLISHED' || e.status === 'SCHEDULED').length
          : null;
      setKpis({
        activeExams,
        students: studentsRes.status === 'fulfilled' ? studentsRes.value.count : null,
        papers: papersRes.status === 'fulfilled' ? papersRes.value.length : null,
        centers: centersRes.status === 'fulfilled' ? centersRes.value.length : null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [fetchSystemStatus, fetchMindChunk, organization?.id]);

  const triggerDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadMindJson = () => {
    if (!mindChunk) return;
    triggerDownload(
      JSON.stringify(mindChunk, null, 2),
      'exam-kraft-mind-chunk.json',
      'application/json'
    );
  };

  const handleDownloadMindMarkdown = () => {
    if (!mindChunk) return;
    const md =
      mindChunk.markdown_prompt ||
      `# ExamKraft Mind Chunk Diagnostic\n\n\`\`\`json\n${JSON.stringify(mindChunk, null, 2)}\n\`\`\``;
    triggerDownload(md, 'exam-kraft-mind-chunk.md', 'text/markdown');
  };

  const handleCopyMindPrompt = async () => {
    if (!mindChunk) return;
    const md =
      mindChunk.markdown_prompt ||
      `# ExamKraft Mind Chunk Diagnostic\n\n\`\`\`json\n${JSON.stringify(mindChunk, null, 2)}\n\`\`\``;
    try {
      await navigator.clipboard.writeText(md);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // Fallback: download if clipboard is unavailable
      handleDownloadMindMarkdown();
    }
  };

  const questionAnomaliesCount = mindChunk?.summary?.question_anomalies_count ?? 0;
  const overdueAttemptsCount = mindChunk?.summary?.stalled_attempts_count ?? 0;
  const systemIssuesCount = mindChunk?.system_health
    ? Number(!mindChunk.system_health.db_ok) +
      Number(!mindChunk.system_health.redis_ok) +
      Number(!mindChunk.system_health.vault_initialized)
    : 0;

  const handleFlushCache = async () => {
    setFlushing(true);
    setFlushMessage(null);
    setStatusError(null);
    try {
      await apiClient.post('/core/cache/flush/');
      setFlushMessage('Cache flushed successfully.');
      await fetchSystemStatus();
    } catch {
      setStatusError('Failed to flush cache.');
    } finally {
      setFlushing(false);
    }
  };

  const [vaultRecoveryPw, setVaultRecoveryPw] = useState('');
  const [vaultRecoveryMsg, setVaultRecoveryMsg] = useState<string | null>(null);
  const [vaultRecoveryLoading, setVaultRecoveryLoading] = useState(false);

  const handleExportVaultRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultRecoveryPw.trim()) return;
    setVaultRecoveryLoading(true);
    setVaultRecoveryMsg(null);
    try {
      const res = await apiService.exportVaultRecovery(vaultRecoveryPw.trim());
      const blob = new Blob([JSON.stringify(res.recovery_bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exam-kraft-vault-recovery-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setVaultRecoveryPw('');
      setVaultRecoveryMsg('Encrypted vault recovery bundle downloaded. Store it offline safely.');
    } catch (err: any) {
      setVaultRecoveryMsg(
        err?.response?.data?.message || 'Unable to export vault recovery bundle.'
      );
    } finally {
      setVaultRecoveryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-6 border border-[#CBD5E1] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[#F1F5F9] text-[#0F172A] border border-[#CBD5E1] mb-2">
            Admin Portal · {user?.role}
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">
            Welcome back, {user?.profile?.full_name || user?.username}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Active Institution:{' '}
            <span className="font-semibold text-[#2563EB]">{organization?.name || '—'}</span>
            {organization?.slug && (
              <span className="text-xs font-mono text-slate-500 ml-2">({organization.slug})</span>
            )}
          </p>
        </div>

        <Link
          to="/admin-portal/exams"
          className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors"
        >
          <CheckCircle size={16} />
          <span>Manage Examinations</span>
        </Link>
      </div>

      {/* Direction B 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Admin KPI Summary">
        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200 flex items-center justify-center">
            <CheckCircle size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Exams</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{kpis.activeExams ?? '—'}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
            <Users size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Enrolled Students</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{kpis.students ?? '—'}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center">
            <FileText size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Question Papers</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{kpis.papers ?? '—'}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
            <Building2 size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Exam Centers</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{kpis.centers ?? '—'}</p>
          </div>
        </div>
      </div>

      {/* System & Cache Health Bar */}
      <section
        aria-label="System and Cache Health"
        className="bg-white rounded-xl p-5 border border-[#CBD5E1]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <Activity size={18} />
            </div>
            <div>
              <h3 className="font-bold text-[#0F172A] text-base">System &amp; Cache Health</h3>
              <p className="text-xs text-slate-500">
                Database connectivity, cache backend, and Redis diagnostics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchSystemStatus}
              disabled={statusLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors"
            >
              <RefreshCw size={14} className={statusLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleFlushCache}
              disabled={flushing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-[#DC2626] hover:bg-red-100 border border-red-200 disabled:opacity-50 transition-colors"
            >
              <Trash2 size={14} />
              <span>{flushing ? 'Flushing...' : 'Flush Cache'}</span>
            </button>
          </div>
        </div>

        {flushMessage && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            {flushMessage}
          </div>
        )}

        {statusError && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
            {statusError}
          </div>
        )}

        {statusLoading && !systemStatus ? (
          <p className="text-sm text-slate-500">Checking database and cache status...</p>
        ) : systemStatus ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-[#CBD5E1] p-4 bg-[#F8FAFC]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                  <Database size={14} />
                  <span>Database</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                    systemStatus.db_ok
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-[#DC2626]'
                  }`}
                >
                  {systemStatus.db_ok ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <p className="text-xs text-slate-700 font-mono break-all">
                {systemStatus.db_engine}
              </p>
            </div>

            <div className="rounded-lg border border-[#CBD5E1] p-4 bg-[#F8FAFC]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A]">
                  <Server size={14} />
                  <span>Cache &amp; Redis</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                    systemStatus.redis_ok
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {systemStatus.redis_ok ? 'Redis Connected' : 'Redis Offline / Fallback'}
                </span>
              </div>
              <p className="text-xs text-slate-700 font-mono break-all">
                {systemStatus.cache_backend}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {/* Mind Chunk — AI Agent Diagnostics Card */}
      <section
        aria-label="Mind Chunk AI Agent Diagnostics"
        className="bg-white rounded-xl p-5 border border-[#CBD5E1]"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center">
              <BrainCircuit size={18} />
            </div>
            <div>
              <h3 className="font-bold text-[#0F172A] text-base">Mind Chunk — AI Agent Diagnostics</h3>
              <p className="text-xs text-slate-500">
                Export live anomaly &amp; health telemetry for Claude, Codex, or Gemini
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchMindChunk}
              disabled={mindLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-50 transition-colors"
            >
              <RefreshCw size={14} className={mindLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMindJson}
              disabled={!mindChunk || mindLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F172A] hover:bg-slate-800 text-white disabled:opacity-40 transition-colors"
            >
              <Download size={14} />
              <span>Download JSON</span>
            </button>
            <button
              type="button"
              onClick={handleCopyMindPrompt}
              disabled={!mindChunk || mindLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2563EB] hover:bg-[#1D4ED8] text-white disabled:opacity-40 transition-colors"
            >
              {copiedPrompt ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedPrompt ? 'Copied AI Prompt' : 'Copy AI Prompt'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMindMarkdown}
              disabled={!mindChunk || mindLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#2563EB]/40 bg-[#EFF6FF] text-[#2563EB] hover:bg-blue-100 disabled:opacity-40 transition-colors"
            >
              <FileText size={14} />
              <span>Download AI Prompt (.md)</span>
            </button>
          </div>
        </div>

        {mindError && (
          <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-medium">
            {mindError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-lg border border-[#CBD5E1] p-4 bg-[#F8FAFC]">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Question Anomalies
            </p>
            <p className="text-2xl font-bold font-mono text-[#DC2626] mt-1">
              {mindLoading && !mindChunk ? '—' : questionAnomaliesCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">High-fail / mis-key candidates</p>
          </div>

          <div className="rounded-lg border border-[#CBD5E1] p-4 bg-[#F8FAFC]">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Overdue Attempts
            </p>
            <p className="text-2xl font-bold font-mono text-[#D97706] mt-1">
              {mindLoading && !mindChunk ? '—' : overdueAttemptsCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Stalled past server deadline</p>
          </div>

          <div className="rounded-lg border border-[#CBD5E1] p-4 bg-[#F8FAFC]">
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              System Issues
            </p>
            <p
              className={`text-2xl font-bold font-mono mt-1 ${
                systemIssuesCount > 0 ? 'text-[#D97706]' : 'text-[#16A34A]'
              }`}
            >
              {mindLoading && !mindChunk ? '—' : systemIssuesCount}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">DB, Redis &amp; Vault checks</p>
          </div>
        </div>
      </section>

      {/* Vault Recovery & Backup */}
      <section className="bg-white rounded-xl p-5 border border-[#CBD5E1] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-bold text-[#0F172A] text-sm">Vault Recovery &amp; Backup</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Export an encrypted backup of your organization&apos;s Post-Quantum Answer Key Vault for offline safekeeping.
            </p>
          </div>
        </div>
        <form onSubmit={handleExportVaultRecovery} className="flex flex-col sm:flex-row gap-2">
          <input
            type="password"
            value={vaultRecoveryPw}
            onChange={(e) => setVaultRecoveryPw(e.target.value)}
            placeholder="Enter Admin Super Password"
            className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs"
            required
          />
          <button
            type="submit"
            disabled={vaultRecoveryLoading}
            className="px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
          >
            <Download size={14} />
            <span>{vaultRecoveryLoading ? 'Exporting…' : 'Export Recovery Bundle'}</span>
          </button>
        </form>
        {vaultRecoveryMsg && (
          <p className="text-xs font-medium text-slate-700">{vaultRecoveryMsg}</p>
        )}
      </section>

      {/* 2x4 Quick Links Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ADMIN_QUICK_LINKS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="bg-white rounded-xl p-5 border border-[#CBD5E1] hover:border-[#2563EB] transition-colors group flex flex-col justify-between"
          >
            <div>
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${item.colorClass}`}>
                {item.icon}
              </div>
              <h2 className="font-bold text-[#0F172A] flex items-center justify-between text-sm">
                <span>{item.title}</span>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-[#2563EB] transition-colors" />
              </h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{item.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default AdminDashboard;
