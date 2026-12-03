import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Home } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { homeForRole } from '../components/layout/ProtectedRoutes';

export const AccessDenied: React.FC = () => {
  const { user } = useAuth();
  const returnPath = user ? homeForRole(user.role) : '/login';

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F1F5F9] text-[#0F172A] p-4">
      <div className="max-w-md w-full bg-[#FFFFFF] rounded-xl border border-[#CBD5E1] shadow-sm overflow-hidden text-center">
        <div className="h-1.5 bg-[#0F172A]" />
        <div className="p-8">
          <div className="w-14 h-14 rounded-lg bg-[#FEF2F2] border border-[#DC2626]/30 text-[#DC2626] flex items-center justify-center mx-auto mb-4">
            <ShieldAlert size={28} />
          </div>
          <h1 className="font-mono text-5xl font-extrabold text-[#0F172A] tracking-tight">403</h1>
          <h2 className="text-lg font-bold text-[#0F172A] mt-2">Access Denied</h2>
          <p className="text-sm text-[#475569] mt-2 mb-5">
            You do not have permission to access this portal or resource.
          </p>
          {user?.role && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] font-mono text-xs font-semibold text-[#475569] mb-6">
              <span>Current Role:</span>
              <span className="text-[#0F172A] font-bold">{user.role}</span>
            </div>
          )}
          <div>
            <Link
              to={returnPath}
              className="inline-flex items-center justify-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition-colors shadow-sm"
            >
              <Home size={16} />
              <span>{user ? 'Return to Dashboard' : 'Go to Login'}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccessDenied;
