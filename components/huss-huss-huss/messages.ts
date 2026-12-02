import type { HussCopy } from '@/content/huss-huss-huss';

export function translateHussMessage(source: string, copy: HussCopy, fallback: (source: string) => string): string {
  const size = source.match(/^Your prepared photo is (\d+) × (\d+) pixels\./);
  if (size) return copy.dimensionsError.replace('{width}', size[1]).replace('{height}', size[2]);
  if (source === 'Choose a photo with each side from 301 to 5,999 pixels and a width-to-height ratio greater than 0.4 and less than 2.5.') return copy.dimensionsHint;
  if (source === 'Could not read this photo. Choose a valid JPEG, PNG or WebP photo and try again.') return copy.unreadablePhoto;
  if (['Invalid Huss Huss Huss options.', 'Huss Huss Huss settings are managed by the server.', 'Choose 480p, 720p or 1080p.'].includes(source)) return copy.invalidOptions;
  return fallback(source);
}
