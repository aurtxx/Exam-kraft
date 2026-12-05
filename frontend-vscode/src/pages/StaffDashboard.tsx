import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../services/api';
import type { Examination } from '../types';
import { useAuth } from '../context/AuthContext';
import {
  FileText,
  Users,
  Building2,
  CheckCircle,
  Plus,
  Search,
  Calendar,
  Layers,
  KeyRound,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';

type ExamStatusFilter = 'ALL' | 'PUBLISHED' | 'DRAFT' | 'SCHEDULED' | 'CLOSED';

export const StaffDashboard: React.FC = () => {
  const { user, organization } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<Examination[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<ExamStatusFilter>('ALL');
  const [thisMonthOnly, setThisMonthOnly] = useState(false);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [counts, setCounts] = useState<{
    students: number | null;
    papers: number | null;
    centers: number | null;
  } | null>(null);
  const [vaultPassword, setVaultPassword] = useState('');
  const [vaultSubmitting, setVaultSubmitting] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultResult, setVaultResult] = useState<{ status: string; public_key_pem?: string } | null>(null);

  const handleInitializeVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vaultPassword.trim()) {
      setVaultError('Please enter a Super Password to initialize the Answer Vault.');
      return;
    }
    setVaultSubmitting(true);
    setVaultError(null);
    try {
      const res = await apiService.setupOrgVault(vaultPassword);
      setVaultResult(res);
      setVaultPassword('');
    } catch (err: any) {
      setVaultError(
        err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Failed to initialize Answer Vault.'
      );
    } finally {
      setVaultSubmitting(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setExams([]);
    setLoadState('loading');
    setCounts(null);
    apiService.getExaminations().then(
      (data) => {
        if (!cancelled) {
          setExams(data);
          setLoadState('ready');
        }
      },
      () => {
        if (!cancelled) setLoadState('error');
      },
    );
    Promise.allSettled([
      apiService.getStudents({ page_size: 1 }),
      apiService.getQuestionBanks(),
      apiService.getCenters(),
    ]).then(([students, papers, centers]) => {
      if (!cancelled) {
        setCounts({
          students: students.status === 'fulfilled' ? students.value.count : null,
          papers: papers.status === 'fulfilled' ? papers.value.length : null,
          centers: centers.status === 'fulfilled' ? centers.value.length : null,
        });
      }
    });
    return () => { cancelled = true; };
  }, [organization?.id]);

  const query = searchTerm.trim().toLowerCase();
  const now = new Date();
  const filteredExams = exams.filter((exam) => {
    const matchesStatus = selectedStatus === 'ALL' || exam.status === selectedStatus;
    const matchesSearch = exam.name.toLowerCase().includes(query) || exam.code?.toLowerCase().includes(query);
    if (!matchesStatus || !matchesSearch) return false;
    if (!thisMonthOnly) return true;

    const date = exam.start_window || exam.created_at;
    if (!date) return false;
    const examDate = new Date(date);
    return examDate.getFullYear() === now.getFullYear() && examDate.getMonth() === now.getMonth();
  });
  const activeExamCount = loadState === 'ready'
    ? exams.filter((exam) => exam.status === 'PUBLISHED' || exam.status === 'SCHEDULED').length
    : '—';

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome */}
      <div className="bg-white rounded-xl p-6 border border-[#CBD5E1] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">
            Welcome back, {user?.profile?.full_name || user?.username}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Active Institution: <span className="font-semibold text-[#2563EB]">{organization?.name || '—'}</span>
            {organization?.slug && <span className="text-xs font-mono text-slate-500 ml-2">({organization.slug})</span>}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button type="button" onClick={() => navigate('/admin-portal/examinations')} className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm px-4 py-2 rounded-lg transition-colors">
            <Plus size={16} />
            <span>Create Exam</span>
          </button>
          <button type="button" onClick={() => navigate('/admin-portal/students')} className="inline-flex items-center gap-2 bg-white hover:bg-[#F1F5F9] text-[#0F172A] border border-[#CBD5E1] font-semibold text-sm px-4 py-2 rounded-lg transition-colors">
            <Users size={16} />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200 flex items-center justify-center font-bold">
            <CheckCircle size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Active Exams</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{activeExamCount}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center font-bold">
            <Users size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Enrolled Students</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{counts?.students ?? '—'}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-bold">
            <FileText size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Question Papers</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{counts?.papers ?? '—'}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-[#CBD5E1] flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center font-bold">
            <Building2 size={22} />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Exam Centers</p>
            <p className="text-2xl font-bold font-mono text-[#0F172A] mt-0.5">{counts?.centers ?? '—'}</p>
          </div>
        </div>
      </div>

      {/* Answer Vault Initialization Card */}
      <section
        aria-label="Answer Vault Initialization"
        className="bg-white rounded-xl p-6 border border-[#CBD5E1] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2563EB] border border-blue-200 flex items-center justify-center">
              <KeyRound size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">Answer Vault</h2>
              <p className="text-xs text-slate-600">
                Initialize your institution&apos;s RSA vault keypair to encrypt candidate answer sheets and unlock results.
              </p>
            </div>
          </div>
          {vaultResult && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              <ShieldCheck size={14} />
              <span>Status: {vaultResult.status}</span>
            </span>
          )}
        </div>

        <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Irreversible Key Loss Warning</p>
            <p className="mt-0.5 text-red-700">
              Your Super Password wraps the organization&apos;s private decryption key. Exam-Kraft does not store this password in plaintext—if lost, encrypted exam submissions cannot be recovered or unlocked.
            </p>
          </div>
        </div>

        {vaultError && (
          <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] text-xs font-semibold">
            {vaultError}
          </div>
        )}

        <form onSubmit={handleInitializeVault} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="password"
            aria-label="Vault Super Password"
            placeholder="Enter Super Password to initialize Answer Vault..."
            value={vaultPassword}
            onChange={(e) => setVaultPassword(e.target.value)}
            className="flex-1 px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
          />
          <button
            type="submit"
            disabled={vaultSubmitting}
            className="inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
          >
            <KeyRound size={15} />
            <span>{vaultSubmitting ? 'Initializing...' : 'Initialize Answer Vault'}</span>
          </button>
        </form>
      </section>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            aria-label="Search examinations"
            placeholder="Search examinations..."
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all placeholder:text-slate-400"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            aria-label="Examination status"
            value={selectedStatus}
            onChange={(event) => setSelectedStatus(event.target.value as ExamStatusFilter)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <option value="ALL">All Statuses</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="CLOSED">Closed</option>
          </select>
          <button
            type="button"
            aria-pressed={thisMonthOnly}
            onClick={() => setThisMonthOnly((enabled) => !enabled)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold ${thisMonthOnly
              ? 'border-primary-300 bg-primary-50 text-primary-700'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            <Calendar size={14} />
            <span>This Month</span>
          </button>
        </div>
      </div>

      {/* Data Table Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-semibold text-base text-slate-800 flex items-center gap-2">
            <Layers size={18} className="text-primary-500" />
            <span>Scheduled & Ongoing Examinations</span>
          </h2>
          <span className="text-xs font-medium text-slate-400">Tenant Scoped Data</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
              <tr>
                <th className="px-6 py-3">Exam Name</th>
                <th className="px-6 py-3">Code</th>
                <th className="px-6 py-3">Duration</th>
                <th className="px-6 py-3">Window</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredExams.map((exam) => (
                <tr key={exam.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4 font-semibold text-slate-900">{exam.name}</td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-500">{exam.code || '—'}</td>
                  <td className="px-6 py-4">{exam.duration_minutes} mins</td>
                  <td className="px-6 py-4 text-xs text-slate-500">
                    {exam.start_window ? new Date(exam.start_window).toLocaleString() : '—'}
                    {' – '}
                    {exam.end_window ? new Date(exam.end_window).toLocaleString() : '—'}
                  </td>
                  <td className="px-6 py-4">{exam.status}</td>
                </tr>
              ))}
              {filteredExams.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center" role="status">
                    {loadState === 'loading' && 'Loading examinations…'}
                    {loadState === 'error' && 'Unable to load examinations.'}
                    {loadState === 'ready' && 'No examinations found.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StaffDashboard;
