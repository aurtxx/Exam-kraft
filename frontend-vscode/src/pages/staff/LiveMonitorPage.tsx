import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { RefreshCw, Clock, ArrowLeft } from 'lucide-react';
import { apiService } from '../../services/api';
import { useWorkbench } from '../../context/WorkbenchContext';

interface LiveCandidateRow {
  student_id: string;
  student_name: string;
  username: string;
  attempt_id: string | null;
  status: string;
  remaining_seconds: number | null;
  server_deadline: string | null;
  answered_count: number;
  total_questions: number;
}

function formatSeconds(sec: number | null): string {
  if (sec === null || sec === undefined) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const LiveMonitorPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { setBreadcrumb } = useWorkbench();
  const [examName, setExamName] = useState('Live Exam Monitor');
  const [candidates, setCandidates] = useState<LiveCandidateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [extendingId, setExtendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSnapshot = useCallback(async () => {
    if (!id) return;
    try {
      const data = await apiService.getExamLiveStatus(id);
      setExamName(data.exam?.name || 'Live Exam Monitor');
      setCandidates(data.candidates || []);
      setError(null);
    } catch {
      setError('Unable to load live invigilator snapshot.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setBreadcrumb(['Examinations', examName, 'Live Monitor']);
  }, [setBreadcrumb, examName]);

  useEffect(() => {
    loadSnapshot();
    const interval = setInterval(loadSnapshot, 10000);
    return () => clearInterval(interval);
  }, [loadSnapshot]);

  const handleExtend = async (attemptId: string, minutes: number) => {
    setExtendingId(attemptId);
    try {
      await apiService.extendAttemptDeadline(attemptId, minutes);
      await loadSnapshot();
    } finally {
      setExtendingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight">{examName} — Live Invigilator</h1>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Auto-refreshes every 10 seconds. Grant server-side emergency time extensions when needed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin-portal/exams"
            className="px-3 py-1.5 rounded border text-xs font-medium inline-flex items-center gap-1"
            style={{ borderColor: 'var(--border-crisp)', backgroundColor: 'var(--bg-surface)' }}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </Link>
          <button
            type="button"
            onClick={loadSnapshot}
            className="px-3 py-1.5 rounded text-xs font-semibold text-white inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded border border-red-300 bg-red-50 text-xs text-red-700">{error}</div>
      )}

      <div
        className="rounded border overflow-x-auto"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-crisp)' }}
      >
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr
              className="border-b font-semibold uppercase tracking-wider text-[11px]"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-crisp)',
                color: 'var(--text-muted)',
              }}
            >
              <th className="py-2.5 px-3">Student</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Remaining</th>
              <th className="py-2.5 px-3">Answered</th>
              <th className="py-2.5 px-3 text-right">Emergency Extension</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="py-8 text-center" style={{ color: 'var(--text-muted)' }}>
                  Loading live candidates…
                </td>
              </tr>
            ) : candidates.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center" style={{ color: 'var(--text-muted)' }}>
                  No candidates assigned or active for this examination.
                </td>
              </tr>
            ) : (
              candidates.map((row) => (
                <tr key={row.student_id} className="border-b" style={{ borderColor: 'var(--border-crisp)' }}>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold">{row.student_name}</div>
                    <div className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {row.username}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold">{row.status}</td>
                  <td className="py-2.5 px-3 font-mono">{formatSeconds(row.remaining_seconds)}</td>
                  <td className="py-2.5 px-3 font-mono">
                    {row.answered_count}/{row.total_questions}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {row.attempt_id && row.status === 'IN_PROGRESS' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={extendingId === row.attempt_id}
                          onClick={() => handleExtend(row.attempt_id!, 5)}
                          className="px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-100 disabled:opacity-50"
                          style={{ borderColor: 'var(--border-crisp)' }}
                        >
                          <Clock className="w-3 h-3" />
                          +5m
                        </button>
                        <button
                          type="button"
                          disabled={extendingId === row.attempt_id}
                          onClick={() => handleExtend(row.attempt_id!, 15)}
                          className="px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-100 disabled:opacity-50"
                          style={{ borderColor: 'var(--border-crisp)' }}
                        >
                          <Clock className="w-3 h-3" />
                          +15m
                        </button>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
