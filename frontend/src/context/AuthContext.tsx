import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import apiClient from '../services/api';
import { User, Organization, OrganizationSettings, AuthResponse } from '../types';

export type LogoutReason = 'user' | 'inactive' | 'unauthorized';

export const AUTH_CHANNEL_NAME = 'examkraft_auth';
export const LOGOUT_STORAGE_KEY = 'examkraft_logout_event';
export const LAST_ACTIVITY_STORAGE_KEY = 'examkraft_last_activity';
export const DEFAULT_INACTIVITY_TIMEOUT_MS = Number(
  import.meta.env.VITE_INACTIVITY_TIMEOUT_MS || 15 * 60 * 1000
);

interface AuthContextType {
  user: User | null;
  organization: Organization | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<AuthResponse>;
  logout: (reason?: LogoutReason) => Promise<void>;
  refreshUser: () => Promise<void>;
  updateOrganizationBranding: (settings: OrganizationSettings) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    if (typeof payload.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
}

export function clearAuthStorage(): void {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('current_user');
  localStorage.removeItem('current_organization');
  localStorage.removeItem('tenant_id');
  localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
}

function redirectToLogin(reason: LogoutReason): void {
  if (typeof window === 'undefined') return;
  const targetReason = reason === 'user' ? 'logged_out' : reason;
  const targetUrl = `/login?reason=${encodeURIComponent(targetReason)}`;
  if (!window.location.pathname.startsWith('/login')) {
    window.location.assign(targetUrl);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const token = localStorage.getItem('access_token');
    if (!token || isTokenExpired(token)) {
      clearAuthStorage();
      return null;
    }
    const cached = localStorage.getItem('current_user');
    return cached ? JSON.parse(cached) : null;
  });
  const [organization, setOrganization] = useState<Organization | null>(() => {
    const token = localStorage.getItem('access_token');
    if (!token || isTokenExpired(token)) {
      return null;
    }
    const cached = localStorage.getItem('current_organization');
    return cached ? JSON.parse(cached) : null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const applyRemoteLogout = useCallback((reason: LogoutReason = 'unauthorized') => {
    clearAuthStorage();
    setUser(null);
    setOrganization(null);
    redirectToLogin(reason);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      setUser(null);
      setOrganization(null);
      setIsLoading(false);
      return;
    }

    try {
      const response = await apiClient.get('/auth/me/');
      if (response.data?.user) {
        setUser(response.data.user);
        localStorage.setItem('current_user', JSON.stringify(response.data.user));
        localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
        if (response.data.user.organization) {
          setOrganization(response.data.user.organization);
          localStorage.setItem('current_organization', JSON.stringify(response.data.user.organization));
          localStorage.setItem('tenant_id', response.data.user.organization.id);
        }
      }
    } catch (err: any) {
      if (err?.response?.status === 401) {
        applyRemoteLogout('unauthorized');
      } else {
        console.warn('Failed to fetch authenticated user profile:', err);
      }
    } finally {
      setIsLoading(false);
    }
  }, [applyRemoteLogout]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Cross-tab logout sync via BroadcastChannel + storage event fallback
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event.data?.type === 'LOGOUT') {
          applyRemoteLogout(event.data.reason || 'unauthorized');
        }
      };
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_STORAGE_KEY && e.newValue) {
        let reason: LogoutReason = 'unauthorized';
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.reason) reason = parsed.reason;
        } catch {
          // ignore malformed payload
        }
        applyRemoteLogout(reason);
      }
      if (e.key === 'access_token' && e.newValue === null) {
        applyRemoteLogout('unauthorized');
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [applyRemoteLogout]);

  const login = async (username: string, password: string): Promise<AuthResponse> => {
    setIsLoading(true);
    try {
      const response = await apiClient.post<AuthResponse>('/auth/login/', {
        username,
        password,
      });

      const data = response.data;
      localStorage.setItem('access_token', data.access);
      localStorage.setItem('refresh_token', data.refresh);
      localStorage.setItem('current_user', JSON.stringify(data.user));
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
      setUser(data.user);

      if (data.organization) {
        setOrganization(data.organization);
        localStorage.setItem('current_organization', JSON.stringify(data.organization));
        localStorage.setItem('tenant_id', data.organization.id);
      } else if (data.user.organization) {
        setOrganization(data.user.organization);
        localStorage.setItem('current_organization', JSON.stringify(data.user.organization));
        localStorage.setItem('tenant_id', data.user.organization.id);
      }

      return data;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = useCallback(async (reason: LogoutReason = 'user') => {
    try {
      const refreshToken = localStorage.getItem('refresh_token');
      await apiClient.post('/auth/logout/', refreshToken ? { refresh: refreshToken } : {}).catch(() => {});
    } finally {
      clearAuthStorage();
      setUser(null);
      setOrganization(null);

      const broadcastReason: LogoutReason = reason === 'user' ? 'unauthorized' : reason;
      try {
        channelRef.current?.postMessage({ type: 'LOGOUT', reason: broadcastReason });
      } catch {
        // ignore closed channel errors
      }
      try {
        localStorage.setItem(
          LOGOUT_STORAGE_KEY,
          JSON.stringify({ ts: Date.now(), reason: broadcastReason })
        );
      } catch {
        // ignore storage errors
      }
      redirectToLogin(reason);
    }
  }, []);

  // Browser inactivity auto-logout (synced across tabs via LAST_ACTIVITY_STORAGE_KEY)
  useEffect(() => {
    if (!user || DEFAULT_INACTIVITY_TIMEOUT_MS <= 0) return;

    let lastRecorded = Date.now();
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(lastRecorded));

    const recordActivity = () => {
      const now = Date.now();
      if (now - lastRecorded > 5000) {
        lastRecorded = now;
        try {
          localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
        } catch {
          // ignore storage errors
        }
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'mousedown',
      'scroll',
      'touchstart',
    ];
    events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));

    const checkInterval = setInterval(() => {
      const raw = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      const last = raw ? Number(raw) : lastRecorded;
      if (!Number.isNaN(last) && Date.now() - last > DEFAULT_INACTIVITY_TIMEOUT_MS) {
        clearInterval(checkInterval);
        logout('inactive');
      }
    }, 10000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      clearInterval(checkInterval);
    };
  }, [user, logout]);

  const updateOrganizationBranding = async (settings: OrganizationSettings) => {
    const response = await apiClient.patch('/organizations/current/', {
      settings,
    });
    if (response.data?.organization) {
      setOrganization(response.data.organization);
      localStorage.setItem('current_organization', JSON.stringify(response.data.organization));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        refreshUser,
        updateOrganizationBranding,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
