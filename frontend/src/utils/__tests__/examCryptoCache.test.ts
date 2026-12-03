import { describe, it, expect, beforeEach } from 'vitest';
import {
  encryptPayload,
  decryptPayload,
  ExamCryptoCache,
} from '../examCryptoCache';

describe('examCryptoCache', () => {
  const secret = 'attempt-secret-key-12345';
  const attemptId = 'attempt-uuid-001';

  beforeEach(async () => {
    await ExamCryptoCache.purgeExamCache(attemptId);
  });

  it('encryptPayload / decryptPayload round-trip hides plaintext and rejects wrong secret', async () => {
    const payload = {
      answers: { q1: 'OPTION_A', q2: '42.5' },
      remainingSeconds: 1800,
    };

    const ciphertext = await encryptPayload(payload, secret);

    expect(typeof ciphertext).toBe('string');
    expect(ciphertext).not.toContain('OPTION_A');
    expect(ciphertext).not.toContain('42.5');
    expect(ciphertext).not.toContain('remainingSeconds');

    const decrypted = await decryptPayload<typeof payload>(ciphertext, secret);
    expect(decrypted).toEqual(payload);

    await expect(
      decryptPayload(ciphertext, 'wrong-secret-key')
    ).rejects.toThrow();
  });

  it('persists encrypted progress and preloaded exam, and purges all state on purgeExamCache', async () => {
    const progress = { pending: { q1: { question_id: 'q1', selected_options: ['A'] } } };
    const examPayload = { attempt_id: attemptId, questions: [{ id: 'q1', text: 'What is 2+2?' }] };

    await ExamCryptoCache.saveEncryptedProgress(attemptId, progress, secret);
    await ExamCryptoCache.cachePreloadedExam(attemptId, examPayload, secret);

    expect(await ExamCryptoCache.loadEncryptedProgress<typeof progress>(attemptId, secret)).toEqual(progress);
    expect(await ExamCryptoCache.loadPreloadedExam<typeof examPayload>(attemptId, secret)).toEqual(examPayload);

    await ExamCryptoCache.purgeExamCache(attemptId);

    expect(await ExamCryptoCache.loadEncryptedProgress(attemptId, secret)).toBeNull();
    expect(await ExamCryptoCache.loadPreloadedExam(attemptId, secret)).toBeNull();
  });

  it('setUploadPendingLock persists across calls and purgeExamCache clears both progress and lock state', async () => {
    expect(await ExamCryptoCache.isUploadPendingLocked(attemptId)).toBe(false);

    await ExamCryptoCache.saveEncryptedProgress(attemptId, { step: 1 }, secret);
    await ExamCryptoCache.setUploadPendingLock(attemptId, true, secret);

    expect(await ExamCryptoCache.isUploadPendingLocked(attemptId)).toBe(true);

    // Clearing lock explicitly
    await ExamCryptoCache.setUploadPendingLock(attemptId, false, secret);
    expect(await ExamCryptoCache.isUploadPendingLocked(attemptId)).toBe(false);

    // Re-locking and purging should clear both progress and lock state
    await ExamCryptoCache.setUploadPendingLock(attemptId, true, secret);
    expect(await ExamCryptoCache.isUploadPendingLocked(attemptId)).toBe(true);

    await ExamCryptoCache.purgeExamCache(attemptId);

    expect(await ExamCryptoCache.isUploadPendingLocked(attemptId)).toBe(false);
    expect(await ExamCryptoCache.loadEncryptedProgress(attemptId, secret)).toBeNull();
  });
});
