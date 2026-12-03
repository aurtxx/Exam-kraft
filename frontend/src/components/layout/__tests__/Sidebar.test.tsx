import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from '../Sidebar';
import Header from '../Header';
import Shell from '../Shell';

const mockUseAuth = vi.fn();

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function renderSidebar(role: 'SUPERADMIN' | 'ORG_ADMIN' | 'FACULTY', isOpen = true) {
  mockUseAuth.mockReturnValue({
    user: {
      id: 'u1',
      username: role.toLowerCase(),
      role,
      profile: { full_name: `${role} User` },
    },
    isLoading: false,
  });

  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[role === 'FACULTY' ? '/teacher' : '/admin-portal']}>
      <Sidebar isOpen={isOpen} />
    </MemoryRouter>
  );
}

describe('Sidebar', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  it('does not render any SaaS boilerplate items for ORG_ADMIN or FACULTY', () => {
    for (const role of ['ORG_ADMIN', 'FACULTY'] as const) {
      const html = renderSidebar(role);
      expect(html).not.toContain('Pro Plans');
      expect(html).not.toContain('Upgrade Plan');
      expect(html).not.toContain('Customize');
      expect(html).not.toContain('Demo Videos');
      expect(html).not.toContain('Payments &amp; Plans');
      expect(html).not.toContain('Payments & Plans');
    }
  });

  it('renders only Dashboard and Question Bank for FACULTY', () => {
    const html = renderSidebar('FACULTY');

    expect(html).toContain('Dashboard');
    expect(html).toContain('href="/teacher"');
    expect(html).toContain('Question Bank');
    expect(html).toContain('href="/teacher/question-bank"');

    expect(html).not.toContain('Students');
    expect(html).not.toContain('Batches');
    expect(html).not.toContain('Faculty');
    expect(html).not.toContain('Centres');
    expect(html).not.toContain('Notices');
    expect(html).not.toContain('Settings');
    expect(html).not.toContain('/admin-portal');
  });

  it('renders all 9 non-commercial admin links for ORG_ADMIN and SUPERADMIN', () => {
    for (const role of ['ORG_ADMIN', 'SUPERADMIN'] as const) {
      const html = renderSidebar(role);
      for (const label of [
        'Dashboard',
        'Exams',
        'Question Bank',
        'Students',
        'Batches',
        'Faculty',
        'Centres',
        'Notices',
        'Settings',
      ]) {
        expect(html).toContain(label);
      }
      expect(html).toContain('href="/admin-portal"');
      expect(html).toContain('href="/admin-portal/exams"');
      expect(html).toContain('href="/admin-portal/question-bank"');
      expect(html).toContain('href="/admin-portal/students"');
      expect(html).toContain('href="/admin-portal/batches"');
      expect(html).toContain('href="/admin-portal/faculty"');
      expect(html).toContain('href="/admin-portal/centers"');
      expect(html).toContain('href="/admin-portal/notices"');
      expect(html).toContain('href="/admin-portal/settings"');
    }
  });

  it('returns empty markup when closed', () => {
    const html = renderSidebar('ORG_ADMIN', false);
    expect(html).toBe('');
  });
});

describe('Header & Shell', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  it('renders Header without Pro Plans or SaaS boilerplate', () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: 'u1',
        username: 'org_admin',
        role: 'ORG_ADMIN',
        profile: { full_name: 'Admin User' },
      },
      organization: { name: 'Apex Coaching' },
      logout: vi.fn(),
      isLoading: false,
    });

    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Header onToggleSidebar={() => {}} isSidebarOpen={true} />
      </MemoryRouter>
    );

    expect(html).toContain('Apex Coaching');
    expect(html).not.toContain('Pro Plans');
    expect(html).not.toContain('Upgrade Plan');
    expect(html).not.toContain('Customize');
    expect(html).not.toContain('Demo Videos');
  });

  it('renders Shell with Direction B canvas and clean workspace for ORG_ADMIN and FACULTY', () => {
    for (const role of ['ORG_ADMIN', 'FACULTY'] as const) {
      mockUseAuth.mockReturnValue({
        user: {
          id: 'u1',
          username: role.toLowerCase(),
          role,
          profile: { full_name: `${role} User` },
        },
        organization: { name: 'NTA Test Academy' },
        logout: vi.fn(),
        isLoading: false,
      });

      const html = renderToStaticMarkup(
        <MemoryRouter initialEntries={[role === 'FACULTY' ? '/teacher' : '/admin-portal']}>
          <Shell />
        </MemoryRouter>
      );

      expect(html).toContain('bg-[#F1F5F9]');
      expect(html).toContain('NTA Test Academy');
      expect(html).not.toContain('Pro Plans');
      expect(html).not.toContain('Upgrade Plan');
    }
  });
});
