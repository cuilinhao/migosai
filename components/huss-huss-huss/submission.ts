import type { GenerationResponse } from '@/lib/contracts';
import type { HussResolution } from '@/lib/huss-huss-huss';

export type UploadedHussPhoto = { fingerprint: string; photo: string };
export type HussCreateBody = { photo: string; resolution: HussResolution; consent: true };
export type HussSubmission = Readonly<{ key: string; fingerprint: string; file: File; consent: true; resolution: HussResolution }>;

export function captureHussSubmission(key: string, fingerprint: string, file: File, consent: boolean, resolution: HussResolution): HussSubmission {
  if (!consent) throw new Error('Please confirm photo consent before generating.');
  return Object.freeze({ key, fingerprint, file, consent: true, resolution });
}

export async function executeHussSubmission(
  submission: HussSubmission,
  cached: UploadedHussPhoto | null,
  upload: (file: File) => Promise<{ key: string }>,
  create: (body: HussCreateBody, key: string) => Promise<GenerationResponse>,
  onUploaded: (photo: UploadedHussPhoto) => void,
  ensureCurrent: () => void,
): Promise<GenerationResponse> {
  ensureCurrent();
  let saved = cached?.fingerprint === submission.fingerprint ? cached : null;
  if (!saved) {
    const { key } = await upload(submission.file);
    ensureCurrent();
    saved = { fingerprint: submission.fingerprint, photo: key };
    onUploaded(saved);
  }
  // 上传与创建都检查当前账号，迟到的响应不能污染下一个账号或重复预约。
  ensureCurrent();
  const result = await create({ photo: saved.photo, resolution: submission.resolution, consent: true }, submission.key);
  ensureCurrent();
  return result;
}
