import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ExternalLink, Loader2 } from 'lucide-react';
import { analyticsApi, StudentResultItem } from '../../services/analyticsApi';
import { useWorkbench } from '../../context/WorkbenchContext';

export const StudentResultsPage: React.FC = () => {
  const { setBreadcrumb, setInspector, setRightOpen } = useWorkbench();
  const [results, setResults] = useState<StudentResultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setBreadcrumb(['Student', 'Results History']);
  }, [setBreadcrumb]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    analyticsApi
      .getStudentResults()
      .then((rows) => {
        if (!active) return;
        setResults(rows);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load results history right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const inspectResult = (item: StudentResultItem) => {
    setSelectedId(item.id);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setRightOpen(true);
    }
    setInspector(
      'Scorecard Summary',
      <div className="space-y-3">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Examination
          </div>
          <div className="font-semibold text-sm mt-0.5">{item.exam_title || 'Assessment'}</div>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded border" style={{ borderColor: 'var(--border-crisp)' }}>
            <div className="text-slate-500">Score</div>
            <div className="font-mono font-bold text-base">
              {item.total_score ?? '—'}
              {item.max_score !== undefined ? ` / ${item.max_score}` : ''}
            </div>
          </div>
          <div className="p-2 rounded border" style={{ borderColor: 'var(--border-crisp)' }}>
            <div className="text-slate-500">Percentage</div>
            <div className="font-mono font-bold text-base">
              {item.percentage !== undefined ? `${item.percentage.toFixed(1)}%` : '—'}
            </div>
          </div>
        </div>
        {item.attempt_id && (
          <Link
            to={`/student/attempts/${item.attempt_id}/report`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          >
            <span>Open Full Report</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <Award className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <span>Results History</span>
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Select any evaluated attempt to preview its scorecard in the Right Inspector.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="p-8 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading results…</span>
        </div>
      ) : error ? (
        <div className="p-4 rounded border border-red-300 bg-red-50 text-xs text-red-700">
          {error}
        </div>
      ) : results.length === 0 ? (
        <div
          className="p-8 rounded border text-center text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-crisp)',
            color: 'var(--text-muted)',
          }}
        >
          No evaluated results available yet.
        </div>
      ) : (
        <div
          className="rounded border overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-crisp)',
          }}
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
                <th className="py-2.5 px-3">Exam</th>
                <th className="py-2.5 px-3">Score</th>
                <th className="py-2.5 px-3">Percentage</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {results.map((item) => {
                const selected = selectedId === item.id;
                return (
                  <tr
                    key={item.id}
                    onClick={() => inspectResult(item)}
                    className="border-b cursor-pointer transition-colors hover:bg-slate-50"
                    style={{
                      borderColor: 'var(--border-crisp)',
                      backgroundColor: selected ? 'var(--accent-soft)' : undefined,
                    }}
                  >
                    <td className="py-2.5 px-3 font-medium">{item.exam_title || 'Assessment'}</td>
                    <td className="py-2.5 px-3 font-mono">
                      {item.total_score ?? '—'}
                      {item.max_score !== undefined ? ` / ${item.max_score}` : ''}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {item.percentage !== undefined ? `${item.percentage.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {item.attempt_id ? (
                        <Link
                          to={`/student/attempts/${item.attempt_id}/report`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold hover:underline"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          Report
                        </Link>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
