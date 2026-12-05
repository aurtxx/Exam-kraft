import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  apiClient,
  normalizeApiBaseUrl,
  prepareRequestHeaders,
  subscribeNetworkStatus,
  NetworkState,
} from '../api';

describe('api service helpers & network status tracker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('normalizes bare Render hostnames to https://<host>.onrender.com/api/v1', () => {
    expect(normalizeApiBaseUrl('exam-kraft-backend')).toBe('https://exam-kraft-backend.onrender.com/api/v1');
    expect(normalizeApiBaseUrl('/api/v1')).toBe('/api/v1');
    expect(normalizeApiBaseUrl('https://api.example.com/api/v1')).toBe('https://api.example.com/api/v1');
  });

  it('strips Content-Type when payload is FormData', () => {
    const headers: Record<string, unknown> = { 'Content-Type': 'application/json', Accept: 'application/json' };
    const fd = new FormData();
    fd.append('file', new Blob(['x']), 'test.zip');
    prepareRequestHeaders(headers, fd);
    expect(headers['Content-Type']).toBeUndefined();
    expect(headers['Accept']).toBe('application/json');
  });

  it('transitions to waking after 2500ms in-flight and returns to connected when settled', async () => {
    const observed: NetworkState[] = [];
    const unsubscribe = subscribeNetworkStatus((s) => observed.push(s));

    let resolveAdapter!: (value: Record<string, unknown>) => void;
    const origAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = (config) =>
      new Promise((resolve) => {
        resolveAdapter = (res) => resolve({ ...(res as any), config });
      });

    const reqPromise = apiClient.get('/health/');
    expect(observed[observed.length - 1]).toBe('connected');

    await vi.advanceTimersByTimeAsync(2600);
    expect(observed).toContain('waking');

    resolveAdapter({
      data: { ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config: {},
    });
    await reqPromise;
    expect(observed[observed.length - 1]).toBe('connected');

    apiClient.defaults.adapter = origAdapter;
    unsubscribe();
  });
});
