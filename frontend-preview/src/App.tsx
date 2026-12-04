import React, { useState } from 'react';
import { PreviewRole, PreviewRoute } from './mockData';
import { LoginPreview } from './pages/LoginPreview';
import { AdminPreview } from './pages/AdminPreview';
import { TeacherPreview } from './pages/TeacherPreview';
import { StudentPreview } from './pages/StudentPreview';
import { CBTExamPreview } from './pages/CBTExamPreview';
import { ResultPreview } from './pages/ResultPreview';
import { ErrorPagesPreview } from './pages/ErrorPagesPreview';
import { CompareDirectionsPreview } from './pages/CompareDirectionsPreview';
import { LandingDocsPreview } from './pages/LandingDocsPreview';

const NAV_ITEMS: { id: PreviewRoute | 'compare' | 'landing'; label: string }[] = [
  { id: 'landing', label: 'Overview & Docker Docs' },
  { id: 'compare', label: 'Compare A / B / C' },
  { id: 'login', label: 'Login' },
  { id: 'admin', label: 'Admin Portal' },
  { id: 'teacher', label: 'Teacher Studio' },
  { id: 'student', label: 'Student Portal' },
  { id: 'cbt', label: 'CBT Exam' },
  { id: 'result', label: 'Result' },
  { id: '403', label: '403 Denied' },
  { id: '404', label: '404' },
];

export const App: React.FC = () => {
  const [route, setRoute] = useState<PreviewRoute | 'compare' | 'landing'>('landing');
  const [role, setRole] = useState<PreviewRole>('STUDENT');

  const navigate = (nextRoute: PreviewRoute | 'compare' | 'landing', nextRole?: PreviewRole) => {
    if (nextRole) setRole(nextRole);
    setRoute(nextRoute);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Persistent Zero-Credential Preview Switcher */}
      <header className="sticky top-0 z-40 bg-[#14181F]/95 backdrop-blur border-b border-white/10 text-white px-4 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-xs font-semibold tracking-wide text-slate-200">
              UI PROTOTYPE • FAKE DATA
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  const inferredRole =
                    item.id === 'admin'
                      ? 'ADMIN'
                      : item.id === 'teacher'
                        ? 'TEACHER'
                        : item.id === 'student' || item.id === 'cbt' || item.id === 'result'
                          ? 'STUDENT'
                          : role;
                  navigate(item.id, inferredRole);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  route === item.id
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {route === 'landing' && <LandingDocsPreview onNavigate={navigate} />}
        {route === 'compare' && <CompareDirectionsPreview onNavigate={navigate} />}
        {route === 'login' && <LoginPreview onNavigate={navigate} />}
        {route === 'admin' && <AdminPreview onNavigate={navigate} />}
        {route === 'teacher' && <TeacherPreview />}
        {route === 'student' && <StudentPreview onNavigate={navigate} />}
        {route === 'cbt' && <CBTExamPreview onNavigate={navigate} />}
        {route === 'result' && <ResultPreview onNavigate={navigate} />}
        {route === '403' && <ErrorPagesPreview type="403" role={role} onNavigate={navigate} />}
        {route === '404' && <ErrorPagesPreview type="404" role={role} onNavigate={navigate} />}
      </main>
    </div>
  );
};

export default App;
