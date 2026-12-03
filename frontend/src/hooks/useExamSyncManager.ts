import { useState, useEffect, useCallback, useRef } from 'react';
import { ExamCryptoCache } from '../utils/examCryptoCache';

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
  const onFlushRef = useRef(onFlush);
  onFlushRef.current = onFlush;
  const onSubmitOnlineRef = useRef(onSubmitOnline);
  onSubmitOnlineRef.current = onSubmitOnline;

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

    syncingRef.current = true;
    try {
      await onFlushRef.current();
      if (isUploadPendingRef.current) {
        await onSubmitOnlineRef.current();
        await ExamCryptoCache.setUploadPendingLock(attemptId, false, secret);
        await ExamCryptoCache.purgeExamCache(attemptId);
        setIsUploadPending(false);
      }
    } catch {
      // Leave pending lock intact so next online event or manual retry can complete upload
    } finally {
      syncingRef.current = false;
    }
  }, [attemptId, secret]);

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
      void syncNow();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncNow]);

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
