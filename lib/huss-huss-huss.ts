import { getVideoCost } from './video-options';

export const HUSS_REFERENCE_PATH = '/templates/huss-huss-huss/reference.mp4';
export const HUSS_SOUNDTRACK_PATH = '/templates/huss-huss-huss/soundtrack.m4a';
export const HUSS_CONFIG = {
  provider: 'kie', model: 'seedance-2-5', duration: 15, aspect: '9:16', generateAudio: false,
} as const;
export const HUSS_RESOLUTIONS = ['480p', '720p', '1080p'] as const;
export type HussResolution = typeof HUSS_RESOLUTIONS[number];
export function isHussResolution(value: unknown): value is HussResolution {
  return typeof value === 'string' && (HUSS_RESOLUTIONS as readonly string[]).includes(value);
}
export function getHussCost(resolution: HussResolution): number {
  if (!isHussResolution(resolution)) throw new Error('Choose 480p, 720p or 1080p.');
  // 复用站内现行的 15 秒积分规则，上游积分不等同于本站积分。
  return getVideoCost(HUSS_CONFIG.duration, resolution, 'seedance-2');
}
export type HussPayload = typeof HUSS_CONFIG & {
  template: 'huss-huss-huss'; workflow: 'reference-edit-v1'; soundtrack: 'huss-huss-huss-v1';
  referencePath: string; soundtrackPath: string; prompt: string;
  photo: string; resolution: HussResolution; consent: true;
};
