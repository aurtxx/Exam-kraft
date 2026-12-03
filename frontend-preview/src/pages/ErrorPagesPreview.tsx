import React from 'react';
import { Compass, ShieldBan } from 'lucide-react';
import { PreviewRole, PreviewRoute } from '../mockData';

interface Props {
  type: '403' | '404';
  role: PreviewRole;
  onNavigate: (route: PreviewRoute) => void;
}

export const ErrorPagesPreview: React.FC<Props> = ({ type, role, onNavigate }) => {
  const homeRoute: PreviewRoute =
    role === 'ADMIN' ? 'admin' : role === 'TEACHER' ? 'teacher' : 'student';

  return (
    <div className="min-h-[calc(100vh-52px)] flex items-center justify-center p-6 animate-enter">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#E5E2D9] shadow-sm p-8 text-center space-y-5">
        <div
          className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
            type === '403' ? 'bg-rose-50 text-rose-600' : 'bg-blue-50 text-[#1D4ED8]'
          }`}
        >
          {type === '403' ? <ShieldBan className="w-7 h-7" /> : <Compass className="w-7 h-7" />}
        </div>
        <div>
          <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
            HTTP {type}
          </span>
          <h1 className="font-serif text-3xl text-slate-900 mt-1">
            {type === '403' ? 'Access Denied' : 'Page Not Found'}
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            {type === '403'
              ? `Your current role (${role}) does not have permission to open this workspace.`
              : 'The examination or portal route you requested does not exist.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(homeRoute)}
          className="w-full py-2.5 px-4 rounded-xl bg-[#14181F] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
        >
          Return to {role} Home
        </button>
      </div>
    </div>
  );
};
