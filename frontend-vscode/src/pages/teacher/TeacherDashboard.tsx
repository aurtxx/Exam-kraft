import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  FileQuestion,
  KeyRound,
  ArrowRight,
  Plus,
  ShieldCheck,
  AlertTriangle,
  Terminal,
  Copy,
  Check,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkbench } from '../../context/WorkbenchContext';
import { apiService, getAdminPublicKey } from '../../services/api';
import type { QuestionBank } from '../../types';

interface VaultKeyState {
  loading: boolean;
  configured: boolean;
  publicKeyPem?: string;
}

export const TeacherDashboard: React.FC = () => {
  const { user, organization } = useAuth();
  const { setBreadcrumb, setInspector, clearInspector } = useWorkbench();
  const [papers, setPapers] = useState<QuestionBank[]>([]);
  const [loading, setLoading] = useState(true);
  const [vaultKey, setVaultKey] = useState<VaultKeyState>({
    loading: true,
    configured: false,
  });
  const [copiedCmd, setCopiedCmd] = useState(false);

  const helperCommand = 'python teacher_capture_helper.py --paper "JEE-Mock-01" --out capture_bundle.zip';

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setVaultKey({ loading: true, configured: false });

    apiService
      .getQuestionBanks()
      .then((data) => {
        if (!cancelled) setPapers(data);
      })
      .catch(() => {
        if (!cancelled) setPapers([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    getAdminPublicKey()
      .then((res) => {
        if (!cancelled) {
          setVaultKey({
            loading: false,
            configured: Boolean(res.configured),
            publicKeyPem: res.public_key_pem,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setVaultKey({ loading: false, configured: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [organization?.id]);

  useEffect(() => {
    setBreadcrumb(['Teacher', 'Overview']);
    setInspector(
      'Vault & Capture Status',
      <div className="space-y-3 text-xs">
        <div className="p-2.5 rounded border" style={{ borderColor: 'var(--border-crisp)', backgroundColor: 'var(--bg-subtle)' }}>
          <div className="font-semibold">Admin Vault Public Key</div>
          <div className="mt-1 font-mono" style={{ color: vaultKey.configured ? 'var(--status-answered)' : 'var(--status-warning)' }}>
            {vaultKey.loading ? 'Checking…' : vaultKey.configured ? 'Configured (Hybrid PQ)' : 'Not configured'}
          </div>
        </div>
        <div className="p-2.5 rounded border" style={{ borderColor: 'var(--border-crisp)' }}>
          <div className="font-semibold">Loaded Question Papers</div>
          <div className="font-mono text-base font-bold mt-0.5">{papers.length}</div>
        </div>
      </div>
    );
    return () => {
      clearInspector();
    };
  }, [setBreadcrumb, setInspector, clearInspector, vaultKey, papers.length]);

  const handleCopyCommand = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(helperCommand).catch(() => {});
    }
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl p-6 border border-[#CBD5E1] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">
              Teacher Studio
            </span>

            {vaultKey.loading ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#F8FAFC] text-[#475569] border border-[#CBD5E1]">
                Checking Org Public Key…
              </span>
            ) : vaultKey.configured ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]">
                <ShieldCheck size={13} />
                Org Public Key active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]">
                <AlertTriangle size={13} />
                Vault Not Initialized
              </span>
            )}
          </div>

          <h1 className="text-xl md:text-2xl font-bold text-[#0F172A] tracking-tight">
            Welcome back, {user?.profile?.full_name || user?.username}
          </h1>
          <p className="text-sm text-[#475569] mt-1">
            Active Institution:{' '}
            <span className="font-semibold text-[#0F172A]">{organization?.name || '—'}</span>
          </p>
        </div>

        <Link
          to="/teacher/question-bank"
          className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors"
        >
          <Plus size={16} />
          <span>Open Question Bank</span>
        </Link>
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/teacher/question-bank"
          className="bg-white rounded-xl p-5 border border-[#CBD5E1] hover:border-[#2563EB] transition-colors group"
        >
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] flex items-center justify-center mb-3">
            <BookOpen size={20} />
          </div>
          <h2 className="font-bold text-[#0F172A] flex items-center justify-between">
            <span>Question Banks</span>
            <ArrowRight size={16} className="text-[#94A3B8] group-hover:text-[#2563EB] transition-colors" />
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            {loading ? 'Loading papers…' : `${papers.length} question bank papers available`}
          </p>
        </Link>

        <Link
          to="/teacher/question-bank"
          className="bg-white rounded-xl p-5 border border-[#CBD5E1] hover:border-[#2563EB] transition-colors group"
        >
          <div className="w-10 h-10 rounded-lg bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0] flex items-center justify-center mb-3">
            <FileQuestion size={20} />
          </div>
          <h2 className="font-bold text-[#0F172A] flex items-center justify-between">
            <span>Capture ZIP &amp; Curation</span>
            <ArrowRight size={16} className="text-[#94A3B8] group-hover:text-[#2563EB] transition-colors" />
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            Import Capture ZIP bundles with WebP/Raw diagrams, LaTeX, and sections.
          </p>
        </Link>

        <Link
          to="/teacher/question-bank"
          className="bg-white rounded-xl p-5 border border-[#CBD5E1] hover:border-[#2563EB] transition-colors group"
        >
          <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] flex items-center justify-center mb-3">
            <KeyRound size={20} />
          </div>
          <h2 className="font-bold text-[#0F172A] flex items-center justify-between">
            <span>Encrypted Answer Keys</span>
            <ArrowRight size={16} className="text-[#94A3B8] group-hover:text-[#2563EB] transition-colors" />
          </h2>
          <p className="text-sm text-[#475569] mt-1">
            {vaultKey.configured
              ? 'RSA Org Public Key active for sealed answer-key bundles.'
              : 'Ask your Org Admin to initialize the Answer Vault before sealing keys.'}
          </p>
        </Link>
      </div>

      {/* Main Content Grid: Recent Question Banks + Desktop Capture Helper */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Recent Question Banks */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-[#CBD5E1] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between">
            <h3 className="font-bold text-[#0F172A] text-sm uppercase tracking-wider">
              Recent Question Bank Papers
            </h3>
            <Link
              to="/teacher/question-bank"
              className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Manage All →
            </Link>
          </div>
          {loading ? (
            <div className="p-6 text-sm text-[#475569]">Loading question banks…</div>
          ) : papers.length === 0 ? (
            <div className="p-6 text-sm text-[#475569]">
              No question banks found yet. Open the Question Bank to create your first paper.
            </div>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]">
              {papers.slice(0, 6).map((paper) => (
                <li
                  key={paper.id}
                  className="px-6 py-3.5 flex items-center justify-between hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="min-w-0 pr-4">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{paper.name}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-[#475569]">
                      <span className="font-mono text-[11px] font-semibold bg-[#F1F5F9] text-[#0F172A] px-1.5 py-0.5 rounded border border-[#CBD5E1]">
                        {paper.exam_type || 'GENERAL'}
                      </span>
                      <span>·</span>
                      <span className="font-mono">{paper.duration_minutes} mins</span>
                      {typeof paper.total_questions === 'number' && (
                        <>
                          <span>·</span>
                          <span className="font-mono">{paper.total_questions} Qs</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Link
                    to="/teacher/question-bank"
                    className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] flex-shrink-0"
                  >
                    Open Studio →
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Desktop Capture Helper Instructions Card */}
        <div className="bg-white rounded-xl border border-[#CBD5E1] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal size={16} className="text-[#2563EB]" />
              <h3 className="font-bold text-[#0F172A] text-sm">
                Desktop Capture Helper Instructions
              </h3>
            </div>
          </div>

          <div className="p-5 space-y-4">
            <p className="text-xs text-[#475569] leading-relaxed">
              Use <code className="font-mono font-semibold text-[#0F172A] bg-[#F1F5F9] px-1.5 py-0.5 rounded border border-[#CBD5E1]">teacher_capture_helper.py</code> on your desktop to snip diagrams into paired{' '}
              <span className="font-mono text-[#0F172A]">_opt.webp</span> +{' '}
              <span className="font-mono text-[#0F172A]">_raw.png</span> assets with a{' '}
              <span className="font-mono text-[#0F172A]">manifest.json</span>.
            </p>

            <div className="rounded-lg bg-[#0F172A] p-3 text-xs font-mono text-[#F8FAFC] relative">
              <div className="pr-8 break-all leading-relaxed">{helperCommand}</div>
              <button
                type="button"
                onClick={handleCopyCommand}
                title="Copy command"
                className="absolute top-2.5 right-2.5 p-1.5 rounded bg-[#1E293B] hover:bg-[#334155] text-[#CBD5E1] transition-colors"
              >
                {copiedCmd ? <Check size={13} className="text-[#16A34A]" /> : <Copy size={13} />}
              </button>
            </div>

            <ol className="space-y-2 text-xs text-[#475569] list-decimal list-inside">
              <li>
                Capture question screenshots with <span className="font-mono text-[#0F172A]">teacher_capture_helper.py</span>.
              </li>
              <li>
                {vaultKey.configured
                  ? 'Seal answer keys using the active Org Public Key.'
                  : 'Initialize the Org Answer Vault in Admin settings to enable encrypted keys.'}
              </li>
              <li>
                Upload the generated <span className="font-mono text-[#0F172A]">.zip</span> in Question Bank → <span className="font-semibold text-[#0F172A]">Capture ZIP</span>.
              </li>
            </ol>

            {vaultKey.configured && vaultKey.publicKeyPem && (
              <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] p-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#16A34A] mb-1">
                  <span>RSA PUBLIC KEY FINGERPRINT</span>
                  <ShieldCheck size={13} />
                </div>
                <p className="font-mono text-[10px] text-[#0F172A] truncate">
                  {vaultKey.publicKeyPem.replace(/-----.*-----/g, '').trim().slice(0, 48)}…
                </p>
              </div>
            )}

            <Link
              to="/teacher/question-bank"
              className="w-full inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition-colors"
            >
              <UploadCloud size={15} />
              <span>Go to Capture ZIP Upload</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeacherDashboard;
