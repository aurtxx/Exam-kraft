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
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import apiClient from '../../services/api';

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

  useEffect(() => {
    fetchSystemStatus();
  }, [fetchSystemStatus]);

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

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-navy-900/10 text-navy-900 mb-2">
            Admin Portal · {user?.role}
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Welcome back, {user?.profile?.full_name || user?.username}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Active Institution:{' '}
            <span className="font-semibold text-primary-600">{organization?.name || '—'}</span>
            {organization?.slug && (
              <span className="text-xs text-slate-400 ml-2">({organization.slug})</span>
            )}
          </p>
        </div>

        <Link
          to="/admin-portal/exams"
          className="inline-flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white font-semibold text-sm px-4 py-2.5 rounded-xl transition-all shadow-sm"
        >
          <CheckCircle size={16} />
          <span>Manage Examinations</span>
        </Link>
      </div>

      {/* Quick Links Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ADMIN_QUICK_LINKS.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-primary-300 transition-all group flex flex-col justify-between"
          >
            <div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${item.colorClass}`}>
                {item.icon}
              </div>
              <h2 className="font-bold text-slate-900 flex items-center justify-between text-sm">
                <span>{item.title}</span>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-primary-600 transition-colors" />
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{item.description}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* System & Cache Health */}
      <section
        aria-label="System and Cache Health"
        className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Activity size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">System &amp; Cache Health</h3>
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
            >
              <RefreshCw size={14} className={statusLoading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleFlushCache}
              disabled={flushing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 transition-colors"
            >
              <Trash2 size={14} />
              <span>{flushing ? 'Flushing...' : 'Flush Cache'}</span>
            </button>
          </div>
        </div>

        {flushMessage && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
            {flushMessage}
          </div>
        )}

        {statusError && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {statusError}
          </div>
        )}

        {statusLoading && !systemStatus ? (
          <p className="text-sm text-slate-500">Checking database and cache status...</p>
        ) : systemStatus ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Database size={14} />
                  <span>Database</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    systemStatus.db_ok
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {systemStatus.db_ok ? 'Connected' : 'Disconnected'}
                </span>
              </div>
              <p className="text-xs text-slate-700 font-mono break-all">
                {systemStatus.db_engine}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/50">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Server size={14} />
                  <span>Cache &amp; Redis</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    systemStatus.redis_ok
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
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
    </div>
  );
};

export default AdminDashboard;
