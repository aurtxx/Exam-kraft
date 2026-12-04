import { useState, useEffect, useCallback, useRef } from 'react';
import { ExamCryptoCache } from '../utils/examCryptoCache';

export function computeJitteredBackoffMs(
  attempt: number,
  rng?: () => number
): number {
  const baseDelay = Math.min(30000, 1000 * 2 ** Math.max(0, attempt));
  const randomValue = rng ? rng() : Math.random();
  const jitter = Math.floor(randomValue * 1000);
  return baseDelay + jitter;
}

export interface UseExamSyncManagerResult {
  isOnline: boolean;
  isUploadPending: boolean;
  syncNow: () => Promise<void>;
  lockAndSubmit: () => Promise<void>;
}

/**
 * Manages online/offline connectivity state, encrypted Upload Pending lock,
 * and automatic synchronization + cache purge when connectivity is restored.
 */
export function useExamSyncManager(
  attemptId: string | null,
  secret: string,
  onFlush: () => Promise<void>,
  onSubmitOnline: () => Promise<void>
): UseExamSyncManagerResult {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isUploadPending, setIsUploadPending] = useState<boolean>(false);

  const isUploadPendingRef = useRef(isUploadPending);
  isUploadPendingRef.current = isUploadPending;

  const syncingRef = useRef(false);
  const retryAttemptRef = useRef(0);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onFlushRef = useRef(onFlush);
  onFlushRef.current = onFlush;
  const onSubmitOnlineRef = useRef(onSubmitOnline);
  onSubmitOnlineRef.current = onSubmitOnline;

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  // Restore Upload Pending lock from encrypted IndexedDB when attemptId is known
  useEffect(() => {
    let cancelled = false;
    if (!attemptId) {
      setIsUploadPending(false);
      return;
    }

    ExamCryptoCache.isUploadPendingLocked(attemptId, secret)
      .then((locked) => {
        if (!cancelled) {
          setIsUploadPending(locked);
        }
      })
      .catch(() => {
        // Ignore storage read errors
      });

    return () => {
      cancelled = true;
    };
  }, [attemptId, secret]);

  const syncNow = useCallback(async () => {
    if (!attemptId) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (syncingRef.current) return;

    clearRetryTimer();
    syncingRef.current = true;
    try {
      await onFlushRef.current();
      if (isUploadPendingRef.current) {
        await onSubmitOnlineRef.current();
        await ExamCryptoCache.setUploadPendingLock(attemptId, false, secret);
        await ExamCryptoCache.purgeExamCache(attemptId);
        setIsUploadPending(false);
      }
      retryAttemptRef.current = 0;
    } catch {
      // Schedule jittered exponential backoff retry so reconnecting clients avoid thundering herd
      if (typeof navigator === 'undefined' || navigator.onLine) {
        const delayMs = computeJitteredBackoffMs(retryAttemptRef.current);
        retryAttemptRef.current += 1;
        retryTimerRef.current = setTimeout(() => {
          retryTimerRef.current = null;
          void syncNow();
        }, delayMs);
      }
    } finally {
      syncingRef.current = false;
    }
  }, [attemptId, secret, clearRetryTimer]);

  const lockAndSubmit = useCallback(async () => {
    if (!attemptId) return;
    const currentlyOnline = typeof navigator !== 'undefined' ? navigator.onLine : isOnline;

    if (!currentlyOnline) {
      await ExamCryptoCache.setUploadPendingLock(attemptId, true, secret);
      setIsUploadPending(true);
      return;
    }

    try {
      await onFlushRef.current();
      await onSubmitOnlineRef.current();
      await ExamCryptoCache.setUploadPendingLock(attemptId, false, secret);
      await ExamCryptoCache.purgeExamCache(attemptId);
      setIsUploadPending(false);
    } catch (err) {
      await ExamCryptoCache.setUploadPendingLock(attemptId, true, secret);
      setIsUploadPending(true);
      throw err;
    }
  }, [attemptId, secret, isOnline]);

  // Listen to browser online/offline events and auto-sync when back online
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setIsOnline(true);
      clearRetryTimer();
      retryAttemptRef.current = 0;
      const jitterDelayMs = computeJitteredBackoffMs(0);
      retryTimerRef.current = setTimeout(() => {
        retryTimerRef.current = null;
        void syncNow();
      }, jitterDelayMs);
    };

    const handleOffline = () => {
      setIsOnline(false);
      clearRetryTimer();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      clearRetryTimer();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow, clearRetryTimer]);

  // If lock was restored while already online, trigger sync automatically
  useEffect(() => {
    if (isUploadPending && isOnline && attemptId) {
      void syncNow();
    }
  }, [isUploadPending, isOnline, attemptId, syncNow]);

  return {
    isOnline,
    isUploadPending,
    syncNow,
    lockAndSubmit,
  };
}

export default useExamSyncManager;
