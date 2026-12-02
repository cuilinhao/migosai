import { describe, expect, it } from 'vitest';
import { captureHussSubmission, executeHussSubmission, type HussCreateBody, type UploadedHussPhoto } from '@/components/huss-huss-huss/submission';
import type { GenerationResponse } from '@/lib/contracts';

const file = new File(['portrait'], 'portrait.jpg', { type: 'image/jpeg' });
const response: GenerationResponse = { id: 'huss-job', status: 'queued', progress: 0 };
const capture = (fingerprint = 'owner:photo:720p') => captureHussSubmission('request-1', fingerprint, file, true, '720p');

describe('Huss paid submission snapshot', () => {
  it('requires consent and freezes resolution before asynchronous upload', () => {
    expect(() => captureHussSubmission('key', 'owner:photo', file, false, '720p')).toThrow('consent');
    expect(Object.isFrozen(capture())).toBe(true);
    expect(capture().resolution).toBe('720p');
  });
  it('reuses an uploaded photo and the same billing key after a lost response', async () => {
    let uploads = 0;
    let cached: UploadedHussPhoto | null = null;
    const requests: (HussCreateBody & { key: string })[] = [];
    const run = () => executeHussSubmission(capture(), cached,
      async () => { uploads++; return { key: 'private/photo' }; },
      async (body, key) => { requests.push({ ...body, key }); if (requests.length === 1) throw new Error('Network lost'); return response; },
      value => { cached = value; }, () => {});
    await expect(run()).rejects.toThrow('Network lost');
    await expect(run()).resolves.toEqual(response);
    expect(uploads).toBe(1);
    expect(requests).toEqual([0, 1].map(() => ({ photo: 'private/photo', resolution: '720p', consent: true, key: 'request-1' })));
  });
  it('does not reuse another account or changed quality upload identity', async () => {
    let uploads = 0;
    await executeHussSubmission(capture('new-owner:photo:1080p'), { fingerprint: 'owner:photo:720p', photo: 'old' },
      async () => { uploads++; return { key: 'new' }; }, async body => { expect(body.photo).toBe('new'); return response; }, () => {}, () => {});
    expect(uploads).toBe(1);
  });
  it('never caches or submits a photo when the account changed during upload', async () => {
    let current = true, saved = false, submitted = false;
    await expect(executeHussSubmission(capture(), null,
      async () => { current = false; return { key: 'old-account-photo' }; },
      async () => { submitted = true; return response; }, () => { saved = true; },
      () => { if (!current) throw new Error('Account changed'); })).rejects.toThrow('Account changed');
    expect({ saved, submitted }).toEqual({ saved: false, submitted: false });
  });
  it('discards a late generation response after the account changes', async () => {
    let current = true;
    await expect(executeHussSubmission(capture(), null, async () => ({ key: 'photo' }),
      async () => { current = false; return response; }, () => {},
      () => { if (!current) throw new Error('Account changed'); })).rejects.toThrow('Account changed');
  });
});
