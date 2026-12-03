import { describe, it, expect, vi, afterEach } from 'vitest';
import { AxiosHeaders } from 'axios';
import apiClient, { prepareRequestHeaders, apiService, setupOrgVault, unlockExamResults } from '../api';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('apiClient FormData handling', () => {
  it('removes application/json Content-Type when payload is FormData', () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const form = new FormData();
    prepareRequestHeaders(headers, form);
    expect(headers['Content-Type']).toBeUndefined();
  });

  it('removes case-insensitive Content-Type from plain object and AxiosHeaders for FormData', () => {
    const plainHeaders: Record<string, unknown> = { 'content-type': 'application/json', Accept: 'application/json' };
    const form = new FormData();
    prepareRequestHeaders(plainHeaders, form);
    expect(plainHeaders['content-type']).toBeUndefined();
    expect(plainHeaders['Accept']).toBe('application/json');

    const axiosHeaders = new AxiosHeaders({ 'Content-Type': 'application/json', Accept: 'application/json' });
    prepareRequestHeaders(axiosHeaders as unknown as Record<string, unknown>, form);
    expect(axiosHeaders.get('Content-Type')).toBeUndefined();
    expect(axiosHeaders.get('Accept')).toBe('application/json');
  });

  it('preserves Content-Type when payload is not FormData', () => {
    const headers: Record<string, unknown> = { 'Content-Type': 'application/json' };
    prepareRequestHeaders(headers, { name: 'test' });
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('preserves FormData payload without JSON serialization in apiClient requests', async () => {
    vi.stubGlobal('localStorage', { getItem: () => null });
    const form = new FormData();
    form.append('file', new Blob(['hello'], { type: 'text/plain' }), 'hello.txt');

    let capturedData: unknown = null;
    await apiClient.post('/upload-test/', form, {
      adapter: async (config) => {
        capturedData = config.data;
        return {
          data: { ok: true },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      },
    });

    expect(capturedData).toBeInstanceOf(FormData);
  });
});

describe('Admin vault and result unlock API methods', () => {
  it('setupOrgVault posts super_password to /organizations/setup-vault/', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { status: 'vault_initialized', public_key_pem: '---BEGIN PUBLIC KEY---' },
    } as never);

    const res = await setupOrgVault('vault-secret-123');
    expect(postSpy).toHaveBeenCalledWith('/organizations/setup-vault/', {
      super_password: 'vault-secret-123',
    });
    expect(res).toEqual({
      status: 'vault_initialized',
      public_key_pem: '---BEGIN PUBLIC KEY---',
    });
    expect(apiService.setupOrgVault).toBe(setupOrgVault);
    postSpy.mockRestore();
  });

  it('unlockExamResults posts super_password to /examinations/:id/unlock-results/', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { status: 'unlocked', unlocked_count: 12, evaluated_count: 12 },
    } as never);

    const res = await unlockExamResults('exam-42', 'super-pass-99');
    expect(postSpy).toHaveBeenCalledWith('/examinations/exam-42/unlock-results/', {
      super_password: 'super-pass-99',
    });
    expect(res).toEqual({
      status: 'unlocked',
      unlocked_count: 12,
      evaluated_count: 12,
    });
    expect(apiService.unlockExamResults).toBe(unlockExamResults);
    postSpy.mockRestore();
  });
});
