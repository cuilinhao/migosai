import type { GenerationResponse } from '@/lib/contracts';
import type { TrendEffectId } from '@/lib/trend-video';

export type VideoTemplate = 'ozil-goal' | 'flyingcar' | 'window-peeper' | 'gangnam-style' | 'huss-huss-huss';
export type VideoHistoryItem = GenerationResponse & { kind: string; template?: VideoTemplate };

export function getResumableVideo(generations: readonly VideoHistoryItem[], template?: VideoTemplate, trendEffect?: TrendEffectId): GenerationResponse | null {
  // Completed history belongs in My Videos; only unfinished work resumes here.
  return generations.find(item => item.kind === 'video' &&
    (template ? item.template === template : !item.template) &&
    (trendEffect ? item.trendEffect === trendEffect : !item.trendEffect) &&
    ['queued', 'reviewing', 'processing'].includes(item.status)) ?? null;
}
