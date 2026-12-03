import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, Home } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { homeForRole } from '../components/layout/ProtectedRoutes';

export const AccessDenied: React.FC = () => {
  const { user } = useAuth();
  const returnPath = user ? homeForRole(user.role) : '/login';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="text-center max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <div className="w-16 h-16 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert size={32} />
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">403</h1>
        <h2 className="text-lg font-semibold text-slate-700 mt-2">Access Denied</h2>
        <p className="text-sm text-slate-500 mt-2 mb-4">
          You do not have permission to access this portal or resource.
        </p>
        {user?.role && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-xs font-semibold text-slate-700 mb-6">
            <span>Current Role:</span>
            <span className="text-primary-600 font-bold">{user.role}</span>
          </div>
        )}
        <div>
          <Link
            to={returnPath}
            className="inline-flex items-center gap-2 bg-primary-500 hover:bg-primary-600 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-all shadow-sm"
          >
            <Home size={16} />
            <span>{user ? 'Return to My Portal' : 'Go to Login'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default AccessDenied;
