import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { ThemeProvider } from '../../context/ThemeContext';
import { WorkbenchProvider } from '../../context/WorkbenchContext';
import { Login } from '../Login';
import { appRoutes } from '../../App';

const mockLogin = vi.fn();

vi.mock('../../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => ({
    isAuthenticated: true,
    user: { id: 's1', username: 'stu1', role: 'STUDENT', profile: { full_name: 'Student One' } },
    login: mockLogin,
    logout: vi.fn(),
  }),
}));

vi.mock('../student/ExamCBTPage', () => ({
  ExamCBTPage: () => <div data-testid="cbt-standalone">Standalone 2-Pane CBT</div>,
}));

describe('Login trimming/429 & Router CBT isolation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('trims leading/trailing whitespace on username and password before login', async () => {
    mockLogin.mockResolvedValue({ id: '1', username: 'alice', role: 'STUDENT' });
    const router = createMemoryRouter([{ path: '/login', element: <Login /> }], {
      initialEntries: ['/login'],
    });

    render(
      <ThemeProvider>
        <WorkbenchProvider>
          <RouterProvider router={router} />
        </WorkbenchProvider>
      </ThemeProvider>
    );

    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: '  alice  ' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: '  secret123  ' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('alice', 'secret123');
    });
  });

  it('shows rate-limit guidance when Login receives HTTP 429', async () => {
    mockLogin.mockRejectedValue({
      response: { status: 429, headers: { 'retry-after': '60' } },
    });
    const router = createMemoryRouter([{ path: '/login', element: <Login /> }], {
      initialEntries: ['/login'],
    });

    render(
      <ThemeProvider>
        <WorkbenchProvider>
          <RouterProvider router={router} />
        </WorkbenchProvider>
      </ThemeProvider>
    );

    fireEvent.change(screen.getByLabelText(/Username/i), { target: { value: 'alice' } });
    fireEvent.change(screen.getByLabelText(/Password/i), { target: { value: 'bad' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByText(/Too many login attempts\. Please wait 60 seconds/i)).toBeInTheDocument();
  });

  it('renders /student/exam/:id/test outside WorkbenchShell in standalone 2-pane CBT mode', async () => {
    const router = createMemoryRouter(appRoutes, {
      initialEntries: ['/student/exam/123/test'],
    });

    render(
      <ThemeProvider>
        <WorkbenchProvider>
          <RouterProvider router={router} />
        </WorkbenchProvider>
      </ThemeProvider>
    );

    expect(await screen.findByTestId('cbt-standalone')).toBeInTheDocument();
    expect(screen.queryByLabelText('Workspace Explorer')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Workbench Status Bar')).not.toBeInTheDocument();
  });
});
