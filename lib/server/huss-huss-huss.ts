import { HUSS_CONFIG, HUSS_REFERENCE_PATH, HUSS_SOUNDTRACK_PATH, getHussCost, isHussResolution, type HussPayload } from '../huss-huss-huss';
import { hussHussHussPrompt } from '../prompts/huss-huss-huss';
import { requireUser } from './auth';
import { matchesHussOptions, reserveGeneration, type Job } from './billing';
import { appOrigin, database, getEnv, moderationConfigured, providerConfigured } from './env';
import { ApiError } from './errors';
import { validatePhoto } from './flyingcar';
import { generationResponse } from './jobs';
import { jsonBody, sameOrigin, sha256 } from './security';

export async function createHussGeneration(request: Request): Promise<Response> {
  const env = await getEnv();
  sameOrigin(request, appOrigin(env));
  const user = await requireUser(request, env);
  const input: unknown = await jsonBody(request);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ApiError(400, 'Invalid Huss Huss Huss options.');
  const options = input as Record<string, unknown>;
  if (Object.keys(options).some(key => !['photo', 'resolution', 'consent'].includes(key))) throw new ApiError(400, 'Huss Huss Huss settings are managed by the server.');
  const header = request.headers.get('Idempotency-Key');
  if (header !== null && !/^[\w-]{8,128}$/.test(header)) throw new ApiError(400, 'Invalid request identifier.');
  const publicOptions = { template: 'huss-huss-huss', photo: options.photo, resolution: options.resolution, consent: options.consent };
  // 已扣款请求先恢复其快照，避免版本升级或临时服务故障触发第二次扣款。
  if (header) {
    const previous = await database(env).prepare('SELECT * FROM generations WHERE user_id=? AND idempotency_key=?').bind(user.id, header).first<Job>();
    if (previous) {
      let saved: unknown;
      try { saved = JSON.parse(previous.payload); } catch { /* 损坏的历史快照不可作为同一次请求恢复。 */ }
      if (previous.kind !== 'video' || !matchesHussOptions(saved, publicOptions)) throw new ApiError(409, 'This request identifier was already used for different options.');
      return Response.json(generationResponse(previous), { status: 202, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  if (!isHussResolution(options.resolution)) throw new ApiError(400, 'Choose 480p, 720p or 1080p.');
  if (options.consent !== true) throw new ApiError(400, 'Please confirm that you have permission to use this photo and agree to the photo terms.');
  providerConfigured(env, 'kie'); providerConfigured(env, 'fal'); moderationConfigured(env);
  const photo = await validatePhoto(env, user.id, options.photo);
  const payload: HussPayload = {
    template: 'huss-huss-huss', ...HUSS_CONFIG, workflow: 'reference-edit-v1', soundtrack: 'huss-huss-huss-v1',
    referencePath: HUSS_REFERENCE_PATH, soundtrackPath: HUSS_SOUNDTRACK_PATH, prompt: hussHussHussPrompt(),
    photo, resolution: options.resolution, consent: true,
  };
  const key = header ?? await sha256(`huss-huss-huss:${JSON.stringify(publicOptions)}:${Math.floor(Date.now() / 60000)}`);
  const job = await reserveGeneration(database(env), user.id, key, 'video', payload, getHussCost(payload.resolution));
  return Response.json(generationResponse(job), { status: 202, headers: { 'Cache-Control': 'no-store' } });
}
