import { describe, it, expect, vi, afterEach } from 'vitest';
import { AxiosHeaders } from 'axios';
import apiClient, { prepareRequestHeaders } from '../api';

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
