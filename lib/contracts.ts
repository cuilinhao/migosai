import type { TrendEffectId, TrendVariantId } from './trend-video';
import type { HussResolution } from './huss-huss-huss';
export type AspectRatio = "9:16" | "16:9" | "4:3" | "3:4" | "1:1";
export type VideoDuration = number;
export type VideoResolution = "720p" | "480p" | "1080p";
export type VideoModel = "wan-3.0" | "seedance-2" | "seedance-2-fast";
export type VideoScene = "hotel-lobby" | "luxury-lobby" | "recording-studio" | "street-cypher";
export type VideoMotion = "template" | "video";
export type VideoSoundtrack = "template" | "song" | "clip" | "ai";
export type VideoSettings = {
  aspect: AspectRatio; duration: VideoDuration; resolution: VideoResolution;
  model: VideoModel; scene: VideoScene; motion: VideoMotion; soundtrack: VideoSoundtrack; topic: string;
};
export type User = { id: string; name: string; email: string; picture?: string; isGuest?: boolean };
export type MeResponse = { user: User | null; credits: number; authConfigured: boolean; googleClientId?: string | null; emailAuthConfigured?: boolean };
export type UploadedPhoto = { key: string };
export type GenerationStatus = "queued" | "reviewing" | "processing" | "completed" | "failed" | "cancelled";
export type GenerationResponse = {
  id: string; status: GenerationStatus; progress: number;
  template?: "ozil-goal" | "flyingcar" | "window-peeper" | "gangnam-style" | "huss-huss-huss";
  hussResolution?: HussResolution;
  trendEffect?: TrendEffectId; trendVariant?: TrendVariantId;
  videoUrl?: string; audioUrls?: string[]; imageUrls?: string[]; error?: string;
  statusMessage?: string;
};
export type CreateVideoRequest = {
  leftImage: string; rightImage: string; aspect: AspectRatio;
  duration: VideoDuration; resolution: VideoResolution; mode?: "human" | "pet";
  model?: VideoModel; scene?: VideoScene; motion?: VideoMotion;
  soundtrack?: VideoSoundtrack; topic?: string;
  referenceVideo?: string; referenceAudio?: string;
};
export type CreateSongRequest = {
  model: "v6" | "v6-wild" | "v6-mini";
  custom: boolean; instrumental: boolean; prompt?: string;
  title?: string; style?: string; lyrics?: string;
};
export type ImageResolution = '1K' | '2K' | '4K';
export type ImageOutputFormat = 'jpg' | 'png';
export type CreateImageRequest = {
  prompt: string; images: string[]; aspect: string;
  resolution: ImageResolution; outputFormat: ImageOutputFormat;
};
