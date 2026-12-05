import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, useAuth, LOGOUT_STORAGE_KEY } from '../AuthContext';
import { Login } from '../../pages/Login';

const Consumer: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  return (
    <div>
      <span data-testid="auth-state">{isAuthenticated ? user?.username : 'anonymous'}</span>
    </div>
  );
};

describe('Cross-tab logout & Verify Identity banner', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('clears authenticated state when another tab writes examkraft_logout_event', async () => {
    const payload = { id: 'u1', username: 'alice', role: 'STUDENT' };
    const fakeHeader = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const fakeBody = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
    localStorage.setItem('access_token', `${fakeHeader}.${fakeBody}.sig`);
    localStorage.setItem('current_user', JSON.stringify(payload));

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('alice');

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: LOGOUT_STORAGE_KEY,
        newValue: JSON.stringify({ ts: Date.now(), reason: 'unauthorized' }),
      })
    );

    await waitFor(() => {
      expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');
    });
  });

  it('displays Unauthorized Verify your identity banner on /login?reason=unauthorized', () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(new Response('{}'));
    render(
      <MemoryRouter initialEntries={['/login?reason=unauthorized']}>
        <AuthProvider>
          <Login />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(screen.getByText(/Unauthorized — Verify your identity to continue/i)).toBeInTheDocument();
  });
});
