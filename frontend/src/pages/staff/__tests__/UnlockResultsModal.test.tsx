import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { UnlockResultsModal } from '../ExaminationsPage';

describe('UnlockResultsModal', () => {
  it('renders inline #DC2626 error inside the modal without closing when 403 error occurs', () => {
    const html = renderToStaticMarkup(
      <UnlockResultsModal
        exam={{ id: 'exam-1', name: 'JEE Mock Test 01', code: 'JEE-M01' }}
        superPassword="wrong-password"
        onPasswordChange={() => {}}
        onSubmit={() => {}}
        onClose={() => {}}
        isSubmitting={false}
        error="Invalid super password. Access denied (403)."
        success={null}
      />
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('Unlock Examination Results');
    expect(html).toContain('JEE Mock Test 01');
    expect(html).toContain('role="alert"');
    expect(html).toContain('text-[#DC2626]');
    expect(html).toContain('Invalid super password. Access denied (403).');
    expect(html).toContain('Unlock Results');
  });

  it('renders unlocked and evaluated counts when unlock succeeds', () => {
    const html = renderToStaticMarkup(
      <UnlockResultsModal
        exam={{ id: 'exam-1', name: 'JEE Mock Test 01', code: 'JEE-M01' }}
        superPassword=""
        onPasswordChange={() => {}}
        onSubmit={() => {}}
        onClose={() => {}}
        isSubmitting={false}
        error=""
        success={{ status: 'unlocked', unlocked_count: 42, evaluated_count: 42 }}
      />
    );

    expect(html).toContain('Results Unlocked Successfully');
    expect(html).toContain('Unlocked: 42');
    expect(html).toContain('Evaluated: 42');
    expect(html).not.toContain('role="alert"');
  });
});
