import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FileQuestion, KeyRound, ArrowRight, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiService } from '../../services/api';
import type { QuestionBank } from '../../types';

export const TeacherDashboard: React.FC = () => {
  const { user, organization } = useAuth();
  const [papers, setPapers] = useState<QuestionBank[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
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
    return () => {
      cancelled = true;
    };
  }, [organization?.id]);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-primary-50 text-primary-600 mb-2">
            Teacher Portal
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight">
            Welcome back, {user?.profile?.full_name || user?.username}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Active Institution:{' '}
            <span className="font-semibold text-primary-600">{organization?.name || '—'}</span>
          </p>
        </div>

        <Link
          to="/teacher/question-bank"
          className="inline-flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white font-semibold text-sm px-4 py-2.5 rounded-xl transition-all shadow-sm"
        >
          <Plus size={16} />
          <span>Open Question Bank</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/teacher/question-bank"
          className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-primary-300 transition-all group"
        >
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-primary-600 flex items-center justify-center mb-3">
            <BookOpen size={22} />
          </div>
          <h2 className="font-bold text-slate-900 flex items-center justify-between">
            <span>Question Banks</span>
            <ArrowRight size={16} className="text-slate-400 group-hover:text-primary-600 transition-colors" />
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {loading ? 'Loading papers…' : `${papers.length} question bank papers available`}
          </p>
        </Link>

        <Link
          to="/teacher/question-bank"
          className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-primary-300 transition-all group"
        >
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
            <FileQuestion size={22} />
          </div>
          <h2 className="font-bold text-slate-900 flex items-center justify-between">
            <span>Question Upload & Curation</span>
            <ArrowRight size={16} className="text-slate-400 group-hover:text-primary-600 transition-colors" />
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Upload, author, and edit questions with LaTeX and sections.
          </p>
        </Link>

        <Link
          to="/teacher/question-bank"
          className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-primary-300 transition-all group"
        >
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <KeyRound size={22} />
          </div>
          <h2 className="font-bold text-slate-900 flex items-center justify-between">
            <span>Answer Keys & Solutions</span>
            <ArrowRight size={16} className="text-slate-400 group-hover:text-primary-600 transition-colors" />
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Add or update answer keys and detailed explanations.
          </p>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Recent Question Bank Papers</h3>
          <Link
            to="/teacher/question-bank"
            className="text-xs font-semibold text-primary-600 hover:underline"
          >
            Manage All
          </Link>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading question banks…</div>
        ) : papers.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No question banks found yet. Open the Question Bank to create your first paper.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {papers.slice(0, 6).map((paper) => (
              <li key={paper.id} className="px-6 py-3.5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{paper.name}</p>
                  <p className="text-xs text-slate-500">
                    {paper.exam_type || 'General'} · {paper.duration_minutes} mins
                  </p>
                </div>
                <Link
                  to="/teacher/question-bank"
                  className="text-xs font-semibold text-primary-600 hover:text-primary-700"
                >
                  Edit Questions →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default TeacherDashboard;
