import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoutes, { homeForRole } from '../ProtectedRoutes';

const mockUseAuth = vi.fn();

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('homeForRole', () => {
  it('returns /student for STUDENT', () => {
    expect(homeForRole('STUDENT')).toBe('/student');
  });

  it('returns /teacher for FACULTY', () => {
    expect(homeForRole('FACULTY')).toBe('/teacher');
  });

  it('returns /admin-portal for ORG_ADMIN and SUPERADMIN', () => {
    expect(homeForRole('ORG_ADMIN')).toBe('/admin-portal');
    expect(homeForRole('SUPERADMIN')).toBe('/admin-portal');
  });
});

describe('ProtectedRoutes', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  function renderAt(path: string, allowedRoles: string[]) {
    return renderToStaticMarkup(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<div>LOGIN_PAGE</div>} />
          <Route element={<ProtectedRoutes allowedRoles={allowedRoles} />}>
            <Route path="/admin-portal" element={<div>ADMIN_PORTAL_CONTENT</div>} />
            <Route path="/teacher" element={<div>TEACHER_PORTAL_CONTENT</div>} />
            <Route path="/student" element={<div>STUDENT_PORTAL_CONTENT</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    );
  }

  it('renders 403 Access Denied view (not a redirect) when STUDENT accesses /admin-portal', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'u1', username: 'stu1', role: 'STUDENT' },
      isLoading: false,
    });

    const html = renderAt('/admin-portal', ['SUPERADMIN', 'ORG_ADMIN']);
    expect(html).toContain('403');
    expect(html).toContain('Access Denied');
    expect(html).toContain('STUDENT');
    expect(html).toContain('href="/student"');
    expect(html).not.toContain('ADMIN_PORTAL_CONTENT');
    expect(html).not.toContain('LOGIN_PAGE');
  });

  it('renders 403 Access Denied view when FACULTY accesses /admin-portal', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'u2', username: 'fac1', role: 'FACULTY' },
      isLoading: false,
    });

    const html = renderAt('/admin-portal', ['SUPERADMIN', 'ORG_ADMIN']);
    expect(html).toContain('403');
    expect(html).toContain('Access Denied');
    expect(html).toContain('FACULTY');
    expect(html).toContain('href="/teacher"');
    expect(html).not.toContain('ADMIN_PORTAL_CONTENT');
  });

  it('renders child route when user role is in allowedRoles', () => {
    mockUseAuth.mockReturnValue({
      user: { id: 'u3', username: 'admin1', role: 'ORG_ADMIN' },
      isLoading: false,
    });

    const html = renderAt('/admin-portal', ['SUPERADMIN', 'ORG_ADMIN']);
    expect(html).toContain('ADMIN_PORTAL_CONTENT');
    expect(html).not.toContain('Access Denied');
  });

  it('does not render protected content or 403 when user is unauthenticated', () => {
    mockUseAuth.mockReturnValue({
      user: null,
      isLoading: false,
    });

    const html = renderAt('/admin-portal', ['SUPERADMIN', 'ORG_ADMIN']);
    expect(html).not.toContain('ADMIN_PORTAL_CONTENT');
    expect(html).not.toContain('Access Denied');
  });
});
