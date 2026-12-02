import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { database, jobEnv } from './helpers';
import { sha256 } from '../lib/server/security';
import { reserveGeneration } from '../lib/server/billing';
import { generationResponse } from '../lib/server/jobs';
import { getResumableVideo, type VideoHistoryItem } from '../components/generator/generation-history';
import { GET } from '../app/api/generations/route';

const routeEnv = vi.hoisted(() => ({ value: {} as any }));
vi.mock('../lib/server/env', async () => ({ ...await vi.importActual('../lib/server/env'), getEnv: async () => routeEnv.value }));
afterEach(() => vi.restoreAllMocks());
const photo = 'users/u/uploads/huss';
const bytes = new Uint8Array(readFileSync(new URL('./fixtures/flyingcar-images/320x480.png', import.meta.url)));
const saved = {
  template: 'huss-huss-huss', provider: 'kie', model: 'seedance-2-5', duration: 15, aspect: '9:16', resolution: '480p', generateAudio: false,
  workflow: 'reference-edit-v1', soundtrack: 'huss-huss-huss-v1', referencePath: '/templates/huss-huss-huss/reference.mp4',
  soundtrackPath: '/templates/huss-huss-huss/soundtrack.m4a', photo, consent: true, prompt: 'Previously frozen editing direction.',
};
async function post(request: Request) { const { POST } = await import('../app/api/huss-huss-huss/generations/route'); return POST(request, undefined); }
async function setup() {
  const d = database(), token = 'h'.repeat(43);
  d.sqlite.prepare("UPDATE users SET credits=1000 WHERE id='u'").run();
  d.sqlite.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,unixepoch()+60)').run(await sha256(token), 'u');
  d.sqlite.prepare('INSERT INTO uploads(key,user_id,content_type) VALUES(?,?,?)').run(photo, 'u', 'image/png');
  const head = vi.fn(async () => ({ size: bytes.length, etag: 'huss-etag', httpMetadata: { contentType: 'image/png' } }));
  const get = vi.fn(async () => ({ size: bytes.length, etag: 'huss-etag', httpMetadata: { contentType: 'image/png' }, arrayBuffer: async () => bytes.slice().buffer }));
  routeEnv.value = { ...jobEnv(d.db), KIE_API_KEY: 'test-key', KIE_MEDIA_HOSTS: 'tempfile.aiquickdraw.com', FAL_KEY: 'fal-key', FAL_MEDIA_HOSTS: 'v3.fal.media', MEDIA: { head, get } };
  const request = (patch: Record<string, unknown> = {}, headers: Record<string, string> = {}) => new Request('https://example.test/api/huss-huss-huss/generations', {
    method: 'POST', headers: { origin: 'https://example.test', cookie: `migos_session=${token}`, 'Content-Type': 'application/json', 'Idempotency-Key': 'huss-once', ...headers },
    body: JSON.stringify({ photo, resolution: '480p', consent: true, ...patch }),
  });
  const row = () => d.sqlite.prepare('SELECT * FROM generations').get() as any;
  const credits = () => d.sqlite.prepare("SELECT credits FROM users WHERE id='u'").get()?.credits;
  return { ...d, request, row, credits, head, get };
}

describe('Huss independent template reservations', () => {
  it('preserves a paid reservation across server prompt, media, workflow and price changes', async () => {
    const d = await setup(); const first = await reserveGeneration(d.db, 'u', 'huss-once', 'video', saved, 100);
    const retry = await reserveGeneration(d.db, 'u', 'huss-once', 'video', { ...saved, prompt: 'New direction', workflow: 'reference-edit-v2', referencePath: '/templates/huss-huss-huss/reference-v2.mp4' }, 150);
    expect(retry.id).toBe(first.id); expect(retry.payload).toBe(first.payload); expect(retry.cost).toBe(100); expect(d.credits()).toBe(900);
  });
  it('exposes an independent public history marker without exposing private options', async () => {
    const d = await setup(); const job = await reserveGeneration(d.db, 'u', 'huss-once', 'video', saved, 150);
    expect(generationResponse(job)).toMatchObject({ template: 'huss-huss-huss', hussResolution: '480p' });
    const response = await GET(new Request('https://example.test/api/generations', { headers: d.request().headers }), undefined);
    const { generations } = await response.json() as { generations: VideoHistoryItem[] };
    expect(getResumableVideo(generations, 'huss-huss-huss')).toMatchObject({ id: job.id, hussResolution: '480p' });
    expect(getResumableVideo(generations, 'flyingcar')).toBeNull();
    expect(getResumableVideo(generations)).toBeNull();
    expect(JSON.stringify(generations)).not.toMatch(/Previously frozen|users\/u\/uploads|reference\.mp4|soundtrack\.m4a/);
  });
  it.each([['480p', 150], ['720p', 300], ['1080p', 600]] as const)('reserves %s at %s credits with server-owned direction', async (resolution, cost) => {
    const d = await setup(); const response = await post(d.request({ resolution }));
    expect(response.status).toBe(202); expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ template: 'huss-huss-huss', status: 'queued' });
    expect(JSON.parse(d.row().payload)).toMatchObject({ ...saved, resolution, prompt: expect.any(String) });
    expect(d.row().cost).toBe(cost); expect(d.credits()).toBe(1000 - cost);
  });
  it.each(['prompt', 'provider', 'model', 'cost', 'duration', 'aspect', 'generateAudio', 'referenceVideo', 'referencePath', 'soundtrackPath', 'workflow', 'soundtrack'])('rejects client-owned %s before debit', async field => {
    const d = await setup(); expect((await post(d.request({ [field]: 'injected' }))).status).toBe(400);
    expect(d.row()).toBeUndefined(); expect(d.credits()).toBe(1000);
  });
  it.each([{ resolution: '4k' }, { resolution: undefined }, { resolution: null }, { consent: false }, { photo: undefined }, { photo: 'users/other/uploads/x' }, { photo: 'https://attacker.test/x.png' }])('rejects invalid public choices %#', async patch => {
    const d = await setup(); expect((await post(d.request(patch))).status).toBe(400); expect(d.row()).toBeUndefined();
  });
  it.each(['missing', 'mismatch', 'small', 'corrupt', 'reference'])('rejects %s stored photo before debit', async defect => {
    const d = await setup();
    if (defect === 'missing') d.head.mockResolvedValueOnce(null as any);
    if (defect === 'mismatch') d.get.mockResolvedValueOnce({ ...await d.get(), etag: 'replaced' });
    if (defect === 'small' || defect === 'corrupt') {
      const invalid = defect === 'small' ? new Uint8Array(readFileSync(new URL('./fixtures/flyingcar-images/200x200.png', import.meta.url))) : bytes.slice(0, 25);
      const metadata = { size: invalid.length, etag: 'huss-etag', httpMetadata: { contentType: 'image/png' } };
      d.head.mockResolvedValueOnce(metadata); d.get.mockResolvedValueOnce({ ...metadata, arrayBuffer: async () => invalid.slice().buffer });
    }
    if (defect === 'reference') d.sqlite.prepare("UPDATE uploads SET media_kind='video' WHERE key=?").run(photo);
    expect((await post(d.request())).status).toBe(400); expect(d.row()).toBeUndefined(); expect(d.credits()).toBe(1000);
  });
  it('recovers the original task before checking missing provider, moderation or media services', async () => {
    const d = await setup(); const first = await reserveGeneration(d.db, 'u', 'huss-once', 'video', { ...saved, workflow: 'older-workflow' }, 100);
    delete routeEnv.value.KIE_API_KEY; delete routeEnv.value.FAL_KEY; delete routeEnv.value.SEEAPI_API_KEY; delete routeEnv.value.MEDIA;
    const response = await post(d.request()); expect(response.status).toBe(202); expect((await response.json() as any).id).toBe(first.id);
    expect(d.row().payload).toBe(first.payload); expect(d.credits()).toBe(900); expect(d.head).not.toHaveBeenCalled();
  });
  it.each([{ resolution: '720p' }, { photo: 'users/u/uploads/other' }])('rejects changed public choices for one billing key %#', async patch => {
    const d = await setup(); await reserveGeneration(d.db, 'u', 'huss-once', 'video', saved, 150);
    expect((await post(d.request(patch))).status).toBe(409); expect(d.credits()).toBe(850);
  });
  it('validates the winning concurrent reservation after the first read misses it', async () => {
    const d = await setup(); const first = await reserveGeneration(d.db, 'u', 'huss-once', 'video', saved, 100);
    const prepare = d.db.prepare.bind(d.db); let hidden = 2;
    vi.spyOn(d.db, 'prepare').mockImplementation(sql => {
      const statement = prepare(sql);
      return sql === 'SELECT * FROM generations WHERE user_id=? AND idempotency_key=?' && hidden-- > 0
        ? { ...statement, bind: (...args: unknown[]) => ({ ...statement.bind(...args), first: async () => null }) } as D1PreparedStatement : statement;
    });
    expect((await post(d.request({ resolution: '720p' }))).status).toBe(409); expect(d.row().payload).toBe(first.payload); expect(d.credits()).toBe(900);
  });
  it('deduplicates concurrent submissions and enforces the real balance', async () => {
    const d = await setup(); d.sqlite.prepare("UPDATE users SET credits=149 WHERE id='u'").run();
    expect((await post(d.request())).status).toBe(402); expect(d.row()).toBeUndefined();
    d.sqlite.prepare("UPDATE users SET credits=150 WHERE id='u'").run();
    const responses = await Promise.all([post(d.request()), post(d.request())]); expect(responses.map(r => r.status)).toEqual([202, 202]);
    expect((await responses[0].json() as any).id).toBe((await responses[1].json() as any).id); expect(d.credits()).toBe(0);
    expect(d.sqlite.prepare("SELECT count(*) n FROM credit_ledger WHERE kind='generation'").get()?.n).toBe(1);
  });
  it.each(['KIE_API_KEY', 'FAL_KEY', 'SEEAPI_API_KEY', 'MEDIA_SIGNING_SECRET'])('rejects new paid work without %s', async key => {
    const d = await setup(); delete routeEnv.value[key]; expect((await post(d.request())).status).toBe(503); expect(d.row()).toBeUndefined();
  });
  it('checks origin and authentication before media access', async () => {
    const d = await setup(); expect((await post(d.request({}, { cookie: '' }))).status).toBe(401);
    expect((await post(d.request({}, { origin: 'https://evil.test' }))).status).toBe(403); expect(d.head).not.toHaveBeenCalled();
  });
  it('keeps the shared guest wallet and implicit request retries idempotent', async () => {
    const d = await setup(); d.sqlite.prepare("UPDATE users SET is_guest=1 WHERE id='u'").run();
    const request = () => { const value = d.request({}, { cookie: `migos_guest_session=${'h'.repeat(43)}` }); value.headers.delete('Idempotency-Key'); return value; };
    const first = await post(request()), second = await post(request());
    expect(first.status).toBe(202); expect(await second.json()).toEqual(await first.json()); expect(d.credits()).toBe(850);
  });
  it('does not recover another account or another template under the same key', async () => {
    const d = await setup(); d.sqlite.prepare("INSERT INTO users(id,email,name,credits) VALUES('other','other@x.test','Other',1000)").run();
    const other = await reserveGeneration(d.db, 'other', 'huss-once', 'video', saved, 150);
    const result = await post(d.request()); expect(result.status).toBe(202); expect((await result.json() as any).id).not.toBe(other.id);
    await reserveGeneration(d.db, 'u', 'different-template', 'video', { ...saved, template: 'flyingcar' }, 150);
    expect((await post(d.request({}, { 'Idempotency-Key': 'different-template' }))).status).toBe(409);
  });
  it('rejects malformed JSON and request identifiers without a debit', async () => {
    const d = await setup();
    for (const body of ['{', 'null', '[]']) { const request = d.request(); expect((await post(new Request(request.url, { method: 'POST', headers: request.headers, body }))).status).toBe(400); }
    for (const key of ['', 'bad', 'x'.repeat(129)]) expect((await post(d.request({}, { 'Idempotency-Key': key }))).status).toBe(400);
    expect(d.row()).toBeUndefined();
  });
});
