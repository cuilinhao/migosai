import type { CreateVideoRequest,CreateSongRequest,GenerationResponse,GenerationStatus } from '../contracts';
import { database,providerConfigured,moderationConfigured,appOrigin,type Env } from './env';
import { refundGeneration,type Job,type JobFence } from './billing';
import { ProviderError,providerRequest,normalizeProviderStatus,providerContentPolicyRejected,usableAsset,musicPayload } from './provider';
import { signedMediaUrl,storeProviderMedia } from './media';
import { videoPrompt } from '../prompts/video';
import { createModerationMediaUrl } from './moderation-media';
import { createVideoModeration, getVideoModeration, SeeApiError } from './seeapi';
import { createKieVideo, createKieOzilGoalVideo, createKieFlyingCarVideo, createKieGangnamStyleVideo, createKieHussVideo, getKieVideo, createKieImage, getKieImage } from './kie';
import type { ImagePayload } from './image-generations';
import { createFalOzilGoalVideo, createFalWindowPeeperVideo, getFalVideo } from './fal';
import { createFalGangnamStyleAudio, createFalWindowPeeperAudio, createFalHussAudio, getFalWindowPeeperAudio, isSoundtrackMediaUrl } from './fal-ffmpeg';
import { ApiError } from './errors';
import type { OzilGoalPayload } from '../ozil-goal';
import type { WindowPeeperPayload } from '../window-peeper';
import type { GangnamStylePayload } from '../gangnam-style';
import type { FlyingCarPayload } from '../flyingcar';
import { getVideoSettings, usesHotelLobbyImageReferences } from '../video-options';
import { getVideoModelUnavailableReason } from '../video-availability';
import { getTrendVideoTemplate } from '../trend-video';
import { isHussResolution, type HussPayload } from '../huss-huss-huss';
type Avatar={key:string;side:'left'|'right';taskId?:string;url?:string};
export function generationResponse(job:Job):GenerationResponse{
 const keys:string[]=JSON.parse(job.result_keys??'[]');
 let template:GenerationResponse['template'];
 let trend:Pick<GenerationResponse,'trendEffect'|'trendVariant'>={};
 let huss:Pick<GenerationResponse,'hussResolution'>={};
 // Return only the public discriminator, never photo keys or prompt metadata.
 if(job.kind==='video')try{const payload=JSON.parse(job.payload),saved=payload?.template;if(saved==='ozil-goal'||saved==='flyingcar'||saved==='window-peeper'||saved==='gangnam-style'||saved==='huss-huss-huss')template=saved;if(saved==='huss-huss-huss'&&isHussResolution(payload.resolution))huss={hussResolution:payload.resolution};const effect=saved==='flyingcar'?getTrendVideoTemplate(payload.trendEffect,payload.trendVariant):undefined;if(effect)trend={trendEffect:effect.effectId,trendVariant:effect.variant};}catch{/* Malformed old metadata must not hide the job. */}
 const approved=job.kind==='video'&&job.moderation_verdict==='passed'&&keys.length===1&&keys[0]===job.moderation_key&&!!job.moderation_etag;
 const unreviewed=job.kind==='video'&&job.status==='completed'&&!approved;
 const statusMessage=job.moderation_verdict==='manual'?'Safety review needs attention. Your video remains unavailable.':job.stage==='manual_review'?'This request needs support review. It will not be retried automatically.':job.stage.startsWith('moderation_')?'Checking video safety before delivery…':(template==='window-peeper'||template==='gangnam-style'||template==='huss-huss-huss')&&(['audio_ready','submitting_audio','audio_polling','audio_storing'].includes(job.stage))?'Adding the template soundtrack…':undefined;
 return {id:job.id,...(template?{template}:{}),...trend,...huss,status:job.status as GenerationStatus,progress:job.progress,...(job.error||unreviewed?{error:job.error??'This video is unavailable until its safety review is completed.'}:{}),...(statusMessage?{statusMessage}:{}),...(job.status==='completed'?(job.kind==='music'?{audioUrls:keys.map(key=>`/api/media/${key}`)}:job.kind==='image'?{imageUrls:keys.map(key=>`/api/media/${key}`)}:approved?{videoUrl:`/api/media/${keys[0]}`}:{ }):{})};
}
class LostLease extends Error {}
async function patch(db:D1Database,id:string,fence:JobFence,fields:Record<string,string|number|null>){
 const names=Object.keys(fields);
 const result=await db.prepare(`UPDATE generations SET ${names.map(n=>`${n}=?`).concat('lease_until=unixepoch()+240').join(',')} WHERE id=? AND lease_owner=? AND stage=? AND lease_until>unixepoch() AND status NOT IN('completed','failed','cancelled')`).bind(...names.map(n=>fields[n]),id,fence.owner,fence.stage).run();
 if(!result.meta.changes)throw new LostLease();
 if(typeof fields.stage==='string')fence.stage=fields.stage;
}

type ModerationState={version:1;requestBody:string;idempotencyKey:string;expiresAt:number;deadline:number;failures:number;taskId?:string;checkedFrames?:number;flaggedFrames?:number;diagnostic?:unknown};
const REVIEW_TIMEOUT=30*60;
const MAX_REVIEW_FAILURES=8;
const CANDIDATE_UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function moderationState(job:Job):ModerationState{
 const state=JSON.parse(job.moderation_state??'null');
 const baseKey=`migosai-video-moderation-${job.id}`,candidate=job.moderation_key?.split('/').at(-1);
 // Existing in-flight tasks keep their legacy key. New keys identify exactly
 // one candidate so replacing a file never replays a prior candidate's review.
 const validKey=state&&(state.idempotencyKey===baseKey||(candidate&&CANDIDATE_UUID.test(candidate)&&state.idempotencyKey===`${baseKey}-${candidate}`));
 if(!state||state.version!==1||typeof state.requestBody!=='string'||!validKey||!Number.isSafeInteger(state.expiresAt)||!Number.isSafeInteger(state.deadline)||!Number.isInteger(state.failures)||state.failures<0||!job.moderation_key||!job.moderation_etag)throw new SeeApiError('Safety review state needs support attention.',false);
 return state;
}
async function holdForReview(db:D1Database,job:Job,fence:JobFence,state?:ModerationState){
 await patch(db,job.id,fence,{stage:'manual_review',status:'reviewing',moderation_verdict:'manual',error:'Safety review could not be completed. Your video is held for review and cannot be downloaded.',...(state?{moderation_state:JSON.stringify(state)}:{})});
}
async function refundBlockedVideo(env:Env,job:Job,fence:JobFence){
 const db=database(env);
 if(job.moderation_verdict==='blocked')await patch(db,job.id,fence,{moderation_cleanup_pending:1});
 await refundGeneration(db,job.id,'failed','This video did not pass the content safety check. Your credits have been returned.',fence);
 await cleanupRejectedVideo(env,job.id).catch(()=>{});
}
async function cleanupRejectedVideo(env:Env,id:string){
 const db=database(env);
 const current=await db.prepare("SELECT moderation_key FROM generations WHERE id=? AND status='failed' AND moderation_verdict='blocked' AND moderation_cleanup_pending=1").bind(id).first<{moderation_key:string|null}>();
 if(!current?.moderation_key)return;
 // Deletion is idempotent. A crash before the acknowledgement leaves the row
 // pending so cron can retry even though the generation is already terminal.
 await env.MEDIA!.delete(current.moderation_key);
 await db.prepare("UPDATE generations SET moderation_cleanup_pending=0 WHERE id=? AND status='failed' AND moderation_verdict='blocked' AND moderation_key=?").bind(id,current.moderation_key).run();
}
async function advanceModeration(env:Env,job:Job,fence:JobFence){
 const db=database(env);
 let state:ModerationState|undefined;
 let blocked=job.moderation_verdict==='blocked';
 try{
  if(blocked){await refundBlockedVideo(env,job,fence);return;}
  state=moderationState(job);
  const now=Math.floor(Date.now()/1000);
  if(job.moderation_verdict!=='pending'||now>=state.deadline||now>=state.expiresAt||state.failures>=MAX_REVIEW_FAILURES){await holdForReview(db,job,fence);return;}
  if(job.stage==='moderation_submitting'){
   // This body and key were committed before the first POST. A crashed or timed-out
   // submission replays exactly the same request, including its signed video URL.
   await patch(db,job.id,fence,{moderation_state:JSON.stringify(state)});
   const task=await createVideoModeration(env,state.requestBody,state.idempotencyKey);
   state.taskId=task.id;state.failures=0;
   await patch(db,job.id,fence,{stage:'moderation_polling',moderation_state:JSON.stringify(state),error:null});
   return;
  }
  if(!state.taskId)throw new SeeApiError('Safety review task is missing.',false);
  const result=await getVideoModeration(env,state.taskId);
  if(result.verdict==='pending'){
   state.failures=0;
   await patch(db,job.id,fence,{moderation_state:JSON.stringify(state),error:null});return;
  }
  state.checkedFrames=result.checkedFrames;state.flaggedFrames=result.flaggedFrames;
  if(result.verdict==='blocked'){
   blocked=true;
   await patch(db,job.id,fence,{moderation_verdict:'blocked',moderation_state:JSON.stringify(state),moderation_cleanup_pending:1});
   await refundBlockedVideo(env,job,fence);return;
  }
  const object=await env.MEDIA!.head(job.moderation_key!);
  if(!object||object.etag!==job.moderation_etag)throw new SeeApiError('The reviewed video is unavailable.',false);
  await patch(db,job.id,fence,{moderation_verdict:'passed',moderation_state:JSON.stringify(state),status:'completed',stage:'terminal',result_keys:JSON.stringify([job.moderation_key]),progress:100,error:null});
 }catch(error){
  if(error instanceof LostLease)throw error;
  if(blocked){
   // A verified block is final for content, but credit/storage recovery is still
   // retryable. Never turn a transient refund failure into manual moderation.
   await patch(db,job.id,fence,{moderation_verdict:'blocked',moderation_cleanup_pending:1,next_poll:Math.floor(Date.now()/1000)+60,error:'This video did not pass the content safety check. Your credit return is being retried.'});
   return;
  }
  if(!state||error instanceof SeeApiError&&!error.retryable){
   if(state&&error instanceof SeeApiError&&error.diagnostic){
    state.diagnostic=error.diagnostic;
   }
   await holdForReview(db,job,fence,state);return;
  }
  state.failures++;
  const now=Math.floor(Date.now()/1000);
  const delay=Math.max(Math.min(300,30*2**(state.failures-1)),error instanceof SeeApiError?error.retryAfter??0:0);
  if(state.failures>=MAX_REVIEW_FAILURES||now+delay>=state.deadline){await holdForReview(db,job,fence);return;}
  await patch(db,job.id,fence,{moderation_state:JSON.stringify(state),next_poll:now+delay,error:'Safety review is temporarily unavailable. We will retry automatically; your video remains private.'});
 }
}

async function quarantineVideo(env:Env,job:Job,fence:JobFence,url:string,cost:number|null,provider:'apimart'|'kie'|'fal'='apimart'){
 const db=database(env),candidate=crypto.randomUUID(),key=`users/${job.user_id}/results/${job.id}/${candidate}`;
 try{
  await storeProviderMedia(env,url,key,'video',provider);
  const object=await env.MEDIA!.head(key);
  if(!object?.etag)throw new Error('Could not verify the stored video.');
  const now=Math.floor(Date.now()/1000),expiresAt=now+3600;
  const videoUrl=await createModerationMediaUrl(env,job.id,key,object.etag,expiresAt);
  const state:ModerationState={version:1,idempotencyKey:`migosai-video-moderation-${job.id}-${candidate}`,expiresAt,deadline:now+REVIEW_TIMEOUT,failures:0,requestBody:JSON.stringify({model:'video-nsfw-filter',endpoint:'video-moderation',provider:'seeapi',input:{video_url:videoUrl,num_frames:32,threshold_offset:0.02,strict_special_care:true,return_frames:'none'}})};
  await patch(db,job.id,fence,{stage:'moderation_submitting',status:'reviewing',progress:95,result_keys:null,moderation_key:key,moderation_etag:object.etag,moderation_verdict:'pending',moderation_state:JSON.stringify(state),provider_cost:cost,error:null});
 }catch(error){
  // Unique keys prevent stale uploaders from overwriting the selected candidate.
  // Read back after an uncertain D1 write before deleting an unselected object.
  try{const current=await db.prepare('SELECT moderation_key FROM generations WHERE id=?').bind(job.id).first<{moderation_key:string|null}>();if(current&&current.moderation_key!==key)await env.MEDIA!.delete(key);}catch{/* Uncertain objects remain private and unlinked. */}
  throw error;
 }
}
type SoundtrackTemplate='window-peeper'|'gangnam-style'|'huss-huss-huss';
type TemplateAudioState={version:1;kind:`${SoundtrackTemplate}-audio`;sourceUrl:string;handle?:string;outputUrl?:string};
function templateAudioState(env:Env,job:Job,template:SoundtrackTemplate):TemplateAudioState{
 let state:TemplateAudioState|null;
 try{state=JSON.parse(job.assets??'null');}catch{state=null;}
 const sourceHosts=template==='window-peeper'?env.FAL_MEDIA_HOSTS:env.KIE_MEDIA_HOSTS;
 if(!state||state.version!==1||state.kind!==`${template}-audio`||!isSoundtrackMediaUrl(state.sourceUrl,sourceHosts??'')
  ||((job.stage==='audio_polling'||job.stage==='audio_storing')&&(typeof state.handle!=='string'||!state.handle))
  ||(job.stage==='audio_storing'&&!isSoundtrackMediaUrl(state.outputUrl,env.FAL_MEDIA_HOSTS??'')))throw new ProviderError('The saved soundtrack preparation state needs support review.',true);
 return state;
}
async function advanceTemplateAudio(env:Env,job:Job,fence:JobFence,template:SoundtrackTemplate,soundtrackPath?:string){
 const db=database(env),state=templateAudioState(env,job,template);
 if(job.stage==='audio_ready'){
  // This checkpoint precedes the external POST. An interrupted submission is
  // reconciled manually instead of creating a second FFmpeg task.
  await patch(db,job.id,fence,{stage:'submitting_audio',status:'processing',progress:87,error:null});
  state.handle=template==='huss-huss-huss'?await createFalHussAudio(env,state.sourceUrl,soundtrackPath):await (template==='gangnam-style'?createFalGangnamStyleAudio:createFalWindowPeeperAudio)(env,state.sourceUrl);
  await patch(db,job.id,fence,{stage:'audio_polling',assets:JSON.stringify(state),error:null});return;
 }
 if(job.stage==='audio_polling'){
  const result=await getFalWindowPeeperAudio(env,state.handle!);
  if(result.status==='failed'){await refundGeneration(db,job.id,'failed','The video soundtrack could not be prepared. Your credits have been returned.',fence);return;}
  if(result.status!=='completed'){await patch(db,job.id,fence,{progress:90,error:null});return;}
  const output=result.result?.videos?.[0]?.url?.[0];
  if(!isSoundtrackMediaUrl(output,env.FAL_MEDIA_HOSTS??''))throw new ProviderError('The prepared video could not be verified. Support must review this request.',true);
  state.outputUrl=output;
  // Saving is its own durable stage: R2 retries read this result rather than
  // resubmitting either the original video model or the audio preparation job.
  await patch(db,job.id,fence,{stage:'audio_storing',assets:JSON.stringify(state),progress:92,error:null});return;
 }
 try{await quarantineVideo(env,job,fence,state.outputUrl!,job.provider_cost,'fal');}
 catch(error){
  if(error instanceof ApiError&&error.status===413){await refundGeneration(db,job.id,'failed','The prepared video exceeds the media limit. Your credits have been returned.',fence);return;}
  throw error;
 }
}
async function advanceImage(env:Env,job:Job,fence:JobFence):Promise<void>{
 const db=database(env),payload=JSON.parse(job.payload) as ImagePayload;
 if(job.stage.startsWith('submitting')){
  await patch(db,job.id,fence,{stage:'manual_review',error:'The provider submission could not be confirmed. Support is reviewing this request; it will not be resubmitted automatically.'});return;
 }
 providerConfigured(env,'kie');
 if(job.stage==='new'||job.stage==='ready'){
  const references=await Promise.all(payload.images.map(key=>signedMediaUrl(env,key)));
  await patch(db,job.id,fence,{stage:'submitting_generation',status:'processing',progress:45});
  const taskId=await createKieImage(env,payload,references);
  await patch(db,job.id,fence,{stage:'polling',provider_id:taskId,error:null});return;
 }
 if(job.stage!=='polling')return;
 const result=await getKieImage(env,job.provider_id!);
 if(result.status==='failed'){
  await refundGeneration(db,job.id,'failed','The provider could not complete your image. Your credits have been returned.',fence);return;
 }
 if(result.status!=='completed'){await patch(db,job.id,fence,{progress:65,error:null});return;}
 const url=result.result?.images[0];
 if(!url)throw new ProviderError('The provider returned an incomplete image. Support must review this generation.',true);
 const key=`users/${job.user_id}/results/${job.id}/${crypto.randomUUID()}`;
 try{
  await storeProviderMedia(env,url,key,'image','kie');
  await patch(db,job.id,fence,{status:'completed',stage:'terminal',result_keys:JSON.stringify([key]),progress:100,error:null});
 }catch(error){
  // A stale worker never overwrites the selected result. If acknowledgement of
  // completion is uncertain, read the row before deleting an unselected object.
  try{const current=await db.prepare('SELECT result_keys FROM generations WHERE id=?').bind(job.id).first<{result_keys:string|null}>();if(current&&!JSON.parse(current.result_keys??'[]').includes(key))await env.MEDIA!.delete(key);}catch{/* Unlinked objects remain private. */}
  throw error;
 }
}
export async function advanceJob(env:Env,id:string):Promise<void>{const db=database(env),owner=crypto.randomUUID();const acquired=await db.prepare("UPDATE generations SET lease_until=unixepoch()+240,lease_owner=? WHERE id=? AND lease_until<unixepoch() AND next_poll<=unixepoch() AND status NOT IN('completed','failed','cancelled') AND stage!='manual_review'").bind(owner,id).run();if(!acquired.meta.changes)return;const job=await db.prepare('SELECT * FROM generations WHERE id=?').bind(id).first<Job>();if(!job||job.lease_owner!==owner)return;const fence:JobFence={owner,stage:job.stage};
 try{
  if(job.kind==='image'){await advanceImage(env,job,fence);return;}
  if(job.kind==='video'&&job.stage.startsWith('moderation_')){await advanceModeration(env,job,fence);return;}
  // Pin the provider on reservation so a rollout never queries or resubmits an
  // existing APIMart task through Kie. Historical payloads remain APIMart jobs.
  const payload=JSON.parse(job.payload) as (CreateVideoRequest&{provider?:'kie';template?:undefined})|OzilGoalPayload|WindowPeeperPayload|FlyingCarPayload|GangnamStylePayload|HussPayload;
  const provider=job.kind==='video'&&payload.provider==='fal'?'fal':job.kind==='video'&&payload.provider==='kie'?'kie':'apimart';
  const audioTemplate=payload.template==='window-peeper'?'window-peeper':payload.template==='gangnam-style'&&payload.soundtrack==='gangnam-style-v1'?'gangnam-style':payload.template==='huss-huss-huss'&&payload.soundtrack==='huss-huss-huss-v1'?'huss-huss-huss':undefined;
  if(payload.provider==='kie'&&payload.template!=='flyingcar'&&payload.template!=='gangnam-style'&&payload.template!=='huss-huss-huss'&&(job.stage==='new'||job.stage==='ready')){
   const unavailableReason=getVideoModelUnavailableReason(payload.model);
   if(unavailableReason)throw new ProviderError(unavailableReason);
  }
  if(job.kind==='video'&&audioTemplate&&['audio_ready','audio_polling','audio_storing'].includes(job.stage)){providerConfigured(env,'fal');await advanceTemplateAudio(env,job,fence,audioTemplate,payload.template==='huss-huss-huss'?payload.soundtrackPath:undefined);return;}
  providerConfigured(env,provider);
  if(job.kind==='video'&&(job.stage==='new'||job.stage==='ready'))moderationConfigured(env);
  if(job.kind==='video'&&(audioTemplate==='gangnam-style'||audioTemplate==='huss-huss-huss')&&(job.stage==='new'||job.stage==='ready'))providerConfigured(env,'fal');
  if(job.stage.startsWith('submitting')){await patch(db,id,fence,{stage:'manual_review',error:'The provider submission could not be confirmed. Support is reviewing this request; it will not be resubmitted automatically.'});return;}
  if(job.kind==='video'&&payload.template==='ozil-goal'&&(job.stage==='new'||job.stage==='ready')){
   const portrait=await signedMediaUrl(env,payload.photo);
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});
   const taskId=payload.provider==='fal'?await createFalOzilGoalVideo(env,portrait):await createKieOzilGoalVideo(env,portrait);
   await patch(db,id,fence,{stage:'polling',provider_id:taskId,status:'processing'});return;
  }
  if(job.kind==='video'&&payload.template==='window-peeper'&&(job.stage==='new'||job.stage==='ready')){
   const portrait=await signedMediaUrl(env,payload.photo);
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});
   const taskId=await createFalWindowPeeperVideo(env,portrait);
   await patch(db,id,fence,{stage:'polling',provider_id:taskId,status:'processing'});return;
  }
  if(job.kind==='video'&&payload.template==='gangnam-style'&&(job.stage==='new'||job.stage==='ready')){
   const images=await Promise.all(payload.photos.map(key=>signedMediaUrl(env,key)));
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});
   const taskId=await createKieGangnamStyleVideo(env,payload,images);
   await patch(db,id,fence,{stage:'polling',provider_id:taskId,status:'processing'});return;
  }
  if(job.kind==='video'&&payload.template==='huss-huss-huss'&&(job.stage==='new'||job.stage==='ready')){
   const image=await signedMediaUrl(env,payload.photo);
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});
   const taskId=await createKieHussVideo(env,payload,image);
   await patch(db,id,fence,{stage:'polling',provider_id:taskId,status:'processing'});return;
  }
  if(job.kind==='video'&&payload.template==='flyingcar'&&(job.stage==='new'||job.stage==='ready')){
   const imageUrl=payload.photo?await signedMediaUrl(env,payload.photo):undefined;
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});
   const taskId=await createKieFlyingCarVideo(env,payload,imageUrl);
   await patch(db,id,fence,{stage:'polling',provider_id:taskId,status:'processing'});return;
  }
  if(provider==='kie'&&!payload.template&&(job.stage==='new'||job.stage==='ready')){
   const references=await Promise.all([payload.leftImage,payload.rightImage].map(key=>signedMediaUrl(env,key)));
   let videoUrls:string[]|undefined,audioUrls:string[]|undefined;
   // Only explicit new settings opt into template media. Never change an old reservation.
   if(payload.model){
    const settings=getVideoSettings(payload),origin=appOrigin(env);
    if(payload.referenceVideo)videoUrls=[await signedMediaUrl(env,payload.referenceVideo)];
    // Wan treats video actors as identity references too. Its built-in Hotel
    // Lobby performance must use the uploaded photos as the only visual input.
    else if(settings.motion==='template'&&settings.scene==='hotel-lobby'&&!usesHotelLobbyImageReferences({...settings,referenceVideo:payload.referenceVideo}))videoUrls=[`${origin}/templates/hotel-lobby/motion-${payload.duration}.mp4`];
    if(settings.soundtrack!=='ai'){
     if(payload.referenceAudio)audioUrls=[await signedMediaUrl(env,payload.referenceAudio)];
     else if(settings.soundtrack==='template')audioUrls=[`${origin}/templates/hotel-lobby/audio-${payload.duration}.wav`];
    }
   }
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});
   const taskId=await createKieVideo(env,payload,references,{videoUrls,audioUrls});
   await patch(db,id,fence,{stage:'polling',provider_id:taskId,status:'processing'});return;
  }
  if(provider==='apimart'&&job.kind==='video'&&!payload.template&&(job.stage==='new'||job.stage==='reviewing')){
   const avatars:Avatar[]=job.assets?JSON.parse(job.assets):[{key:payload.leftImage,side:'left'},{key:payload.rightImage,side:'right'}];
   const index=avatars.findIndex(a=>!a.url);const avatar=avatars[index];
   if(avatar&&!avatar.taskId){const source=await signedMediaUrl(env,avatar.key);await patch(db,id,fence,{stage:'submitting_avatar',status:'reviewing',assets:JSON.stringify(avatars)});const data=await providerRequest(env,'/v1/seedance2/private-avatar',{group:{name:`${id}-${avatar.side}`},asset_type:'Image',assets:[{url:source,name:`${id}-${avatar.side}`}]});if(typeof data?.id!=='string')throw new ProviderError('Image review submission could not be confirmed.',true);avatar.taskId=data.id;await patch(db,id,fence,{stage:'reviewing',assets:JSON.stringify(avatars),progress:10+index*15});return;}
   if(avatar){const data=await providerRequest(env,`/v1/tasks/${encodeURIComponent(avatar.taskId!)}`);const status=normalizeProviderStatus(data?.status);if(status==='failed'||status==='cancelled'){await refundGeneration(db,id,status,'Image review failed. Your credits have been returned.',fence);return;}if(status!=='completed')return;avatar.url=usableAsset(data.result);await patch(db,id,fence,{assets:JSON.stringify(avatars),progress:25+index*15});if(avatars.some(a=>!a.url))return;}
   await patch(db,id,fence,{stage:'ready',assets:JSON.stringify(avatars)});return;
  }
  if(!payload.template&&(job.stage==='ready'||job.kind==='music'&&job.stage==='new')){
   const avatars:Avatar[]=JSON.parse(job.assets??'[]');const body=job.kind==='video'?{model:'seedance-2.0-fast',image_urls:avatars.map(a=>a.url),prompt:videoPrompt(payload),duration:payload.duration,resolution:payload.resolution,size:payload.aspect,generate_audio:true,nsfw_check:true}:musicPayload(JSON.parse(job.payload) as CreateSongRequest);
   await patch(db,id,fence,{stage:'submitting_generation',status:'processing',progress:45});const data=await providerRequest(env,job.kind==='video'?'/v1/videos/generations':'/v1/music/generations',body);if(typeof data?.[0]?.task_id!=='string')throw new ProviderError('Generation submission could not be confirmed.',true);await patch(db,id,fence,{stage:'polling',provider_id:data[0].task_id,status:'processing'});return;
  }
  if(job.stage==='polling'){
   const data=provider==='fal'?await getFalVideo(env,job.provider_id!):payload.provider==='kie'?await getKieVideo(env,job.provider_id!,payload.model):await providerRequest(env,`${job.kind==='video'?'/v1/tasks/':'/v1/music/tasks/'}${encodeURIComponent(job.provider_id!)}`);const status=normalizeProviderStatus(data?.status);
   if(status==='failed'||status==='cancelled'){const message=job.kind==='video'&&status==='failed'&&providerContentPolicyRejected(data)?'The generation service rejected this content. Please use different reference photos. Your credits have been returned.':'The provider could not complete your generation. Your credits have been returned.';await refundGeneration(db,id,status,message,fence);return;}
   if(status!=='completed'){await patch(db,id,fence,{progress:Math.max(45,Math.min(95,Number(data?.progress)||45)),error:null});return;}
   const urls=job.kind==='video'?[data?.result?.videos?.[0]?.url?.[0]]:data?.result?.music?.map((m:{audio_url?:string})=>m.audio_url);
   if(!Array.isArray(urls)||!urls.length||urls.length>4||urls.some(u=>typeof u!=='string'))throw new ProviderError('The provider returned an incomplete result. Support must review this generation.',true);
   if(job.kind==='video'&&audioTemplate){
    if(!isSoundtrackMediaUrl(urls[0],(audioTemplate==='window-peeper'?env.FAL_MEDIA_HOSTS:env.KIE_MEDIA_HOSTS)??''))throw new ProviderError('The source video could not be verified. Support must review this request.',true);
    const state:TemplateAudioState={version:1,kind:`${audioTemplate}-audio`,sourceUrl:urls[0]};
    await patch(db,id,fence,{stage:'audio_ready',status:'processing',assets:JSON.stringify(state),progress:85,provider_cost:typeof data.cost==='number'?data.cost:null,result_keys:null,moderation_state:null,moderation_verdict:null,moderation_key:null,moderation_etag:null,error:null});return;
   }
   if(job.kind==='video'){await quarantineVideo(env,job,fence,urls[0],typeof data.cost==='number'?data.cost:null,provider);return;}
   const keys:string[]=[];for(let i=0;i<urls.length;i++)keys.push(await storeProviderMedia(env,urls[i],`users/${job.user_id}/results/${job.id}/${i}`,job.kind));
   await patch(db,id,fence,{status:'completed',stage:'terminal',result_keys:JSON.stringify(keys),progress:100,error:null,provider_cost:typeof data.cost==='number'?data.cost:null});return;
  }
 }catch(error){
  try {
  if(error instanceof LostLease)return;
  if(error instanceof ProviderError&&error.transientQuery){await patch(db,id,fence,{error:'The provider status is temporarily unavailable. We will check this saved task again.'});}
  else if(error instanceof ProviderError&&error.uncertain){await patch(db,id,fence,{stage:'manual_review',error:error.message});}
  else if(error instanceof ProviderError&&job.stage!=='polling'){await refundGeneration(db,id,'failed',error.message+' Your credits have been returned.',fence);}
  else {await patch(db,id,fence,{error:job.stage==='polling'?'The result is delayed. We will keep checking automatically.':'The service is temporarily unavailable. Your request is saved.'});}
  } catch(recoveryError) { if(!(recoveryError instanceof LostLease))throw recoveryError; }
 }finally{await db.prepare('UPDATE generations SET lease_until=0,lease_owner=NULL,next_poll=CASE WHEN next_poll>unixepoch() THEN next_poll ELSE unixepoch()+30 END WHERE id=? AND lease_owner=? AND stage=?').bind(id,owner,fence.stage).run();}
}
export async function runDueJobs(env:Env):Promise<void>{if(!env.DB)return;await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE expires_at<unixepoch()'),env.DB.prepare('DELETE FROM oauth_states WHERE expires_at<unixepoch()')]);const cleanup=await env.DB.prepare("SELECT id FROM generations WHERE moderation_cleanup_pending=1 AND status='failed' AND moderation_verdict='blocked' LIMIT 10").all<{id:string}>();for(const row of cleanup.results)await cleanupRejectedVideo(env,row.id).catch(()=>{});const due=await env.DB.prepare("SELECT id FROM generations WHERE status NOT IN('completed','failed','cancelled') AND stage!='manual_review' AND next_poll<=unixepoch() AND lease_until<unixepoch() ORDER BY next_poll,created_at LIMIT 10").all<{id:string}>();for(const row of due.results)await advanceJob(env,row.id);}
