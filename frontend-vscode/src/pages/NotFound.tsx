import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Home } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] text-[#0F172A] p-4">
      <div className="max-w-md w-full bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] shadow-sm overflow-hidden text-center">
        <div className="h-1.5 bg-[#0F172A]" />
        <div className="p-8">
          <div className="w-14 h-14 rounded-lg bg-[#FFFBEB] border border-[#D97706]/30 text-[#D97706] flex items-center justify-center mx-auto mb-4">
            <AlertTriangle size={28} />
          </div>
          <h1 className="font-mono text-5xl font-extrabold text-[#0F172A] tracking-tight">404</h1>
          <h2 className="text-lg font-bold text-[#0F172A] mt-2">Page Not Found</h2>
          <p className="text-sm text-[#475569] mt-2 mb-6">
            The requested page or route does not exist in the Exam-Kraft platform.
          </p>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors shadow-sm"
          >
            <Home size={16} />
            <span>Return to Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
