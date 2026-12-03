import React, { useState } from 'react';
import {
  Database,
  HardDrive,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Unlock,
  Users,
} from 'lucide-react';
import { MOCK_EXAMS, MOCK_USERS, PreviewRoute } from '../mockData';

interface Props {
  onNavigate: (route: PreviewRoute) => void;
}

export const AdminPreview: React.FC<Props> = ({ onNavigate }) => {
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [superPassword, setSuperPassword] = useState('');
  const [unlockedExamId, setUnlockedExamId] = useState<string | null>(null);
  const [cacheFlushed, setCacheFlushed] = useState(false);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 space-y-8 animate-enter">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E2D9] pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-[#1D4ED8] font-semibold">
            Admin Control Tower • ORG_ADMIN
          </span>
          <h1 className="font-serif text-3xl md:text-4xl text-slate-900 mt-1">
            Organization, Exams & Vault Operations
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('403')}
            className="px-3.5 py-2 rounded-xl border border-[#E5E2D9] bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-600" /> Test 403 Page
          </button>
          <button
            type="button"
            onClick={() => setUnlockModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#14181F] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <Unlock className="w-3.5 h-3.5" /> Unlock Results with Super Password
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Candidates', value: '1,284', sub: '94% online synced', icon: Users },
          { label: 'Locked Answer Vaults', value: '3 Papers', sub: 'Awaiting super key', icon: Lock },
          { label: 'Redis Cache', value: 'Connected', sub: '14.2k keys • 1.8 ms', icon: HardDrive },
          { label: 'Primary Database', value: 'PostgreSQL 16', sub: 'Pool healthy (12/100)', icon: Database },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-2xl border border-[#E5E2D9] p-5 shadow-sm">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-semibold uppercase tracking-wider">{kpi.label}</span>
              <kpi.icon className="w-4 h-4 text-[#1D4ED8]" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2 font-mono">{kpi.value}</div>
            <div className="text-xs text-slate-500 mt-1">{kpi.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Exam Sessions & Result Unlock */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#E5E2D9] shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E2D9] flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Exam Papers & Result Evaluation</h2>
            <span className="text-xs font-mono text-slate-500">Admin-only unlock</span>
          </div>
          <div className="divide-y divide-[#F0EDE5]">
            {MOCK_EXAMS.map((exam) => {
              const isUnlocked = exam.vaultUnlocked || unlockedExamId === exam.id;
              return (
                <div
                  key={exam.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">{exam.title}</span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {exam.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {exam.pattern} • {exam.questionsCount} Qs • {exam.window}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onNavigate('result')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100"
                      >
                        View Published Results
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setUnlockModalOpen(true)}
                        className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold hover:bg-amber-100 flex items-center gap-1.5"
                      >
                        <KeyRound className="w-3.5 h-3.5" /> Unlock & Grade
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* System & Cache Health */}
        <div className="bg-white rounded-2xl border border-[#E5E2D9] shadow-sm p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h2 className="font-bold text-slate-900">Redis & Database Management</h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-2 border-b border-[#F0EDE5]">
                <span className="text-slate-500">Cache Backend</span>
                <span className="font-mono font-semibold text-emerald-700">RedisCache (Online)</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F0EDE5]">
                <span className="text-slate-500">DB Engine</span>
                <span className="font-mono font-semibold text-slate-900">postgresql (prod)</span>
              </div>
              <div className="flex justify-between py-2 border-b border-[#F0EDE5]">
                <span className="text-slate-500">CLI Migration</span>
                <span className="font-mono text-slate-700">scripts/db_manage.sh</span>
              </div>
            </div>
            {cacheFlushed && (
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
                Redis cache flushed cleanly.
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCacheFlushed(true)}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:border-slate-900 text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Flush Redis Cache
          </button>
        </div>
      </div>

      {/* Role Directory */}
      <div className="bg-white rounded-2xl border border-[#E5E2D9] shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E2D9] flex items-center justify-between">
          <h2 className="font-bold text-slate-900">Role & Access Directory</h2>
          <span className="text-xs text-slate-500">Teachers restricted to Question Bank only</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF9F6] text-xs font-mono uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Member</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Assignment</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDE5]">
              {MOCK_USERS.map((u) => (
                <tr key={u.name} className="hover:bg-[#FAF9F6]/70">
                  <td className="px-6 py-3 font-semibold text-slate-900">{u.name}</td>
                  <td className="px-6 py-3 font-mono text-xs">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800">{u.role}</span>
                  </td>
                  <td className="px-6 py-3 text-slate-600 text-xs">{u.batch}</td>
                  <td className="px-6 py-3 text-xs font-medium text-emerald-700">{u.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Super Password Modal */}
      {unlockModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E2D9] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900">Unlock Teacher Answer Vault</h3>
                <p className="text-xs text-slate-500">
                  Decrypts teacher answer keys in memory to evaluate pending attempts.
                </p>
              </div>
            </div>
            <input
              type="password"
              placeholder="Enter Organization Admin Super Password"
              value={superPassword}
              onChange={(e) => setSuperPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUnlockModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnlockedExamId('ex-jee-2026');
                  setUnlockModalOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#14181F] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
              >
                Decrypt & Grade Results
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
