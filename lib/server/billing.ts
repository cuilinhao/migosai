import { ApiError } from './errors';
import { getTrendVideoTemplate } from '../trend-video';
export type Job={id:string;user_id:string;idempotency_key:string;kind:'video'|'music'|'image';payload:string;cost:number;status:string;stage:string;provider_id:string|null;assets:string|null;result_keys:string|null;error:string|null;progress:number;provider_cost:number|null;lease_until:number;lease_owner:string|null;next_poll:number;created_at:number;moderation_state:string|null;moderation_verdict:string|null;moderation_key:string|null;moderation_etag:string|null};
/** 仅比较用户可选项，保留首次预约的模型、媒体、提示词和积分快照。 */
export function matchesHussOptions(previous:unknown,next:unknown):boolean{
 if(!previous||typeof previous!=='object'||Array.isArray(previous)||!next||typeof next!=='object'||Array.isArray(next))return false;
 const a=previous as Record<string,unknown>,b=next as Record<string,unknown>;
 return a.template==='huss-huss-huss'&&b.template==='huss-huss-huss'
  &&typeof a.photo==='string'&&a.photo===b.photo&&a.resolution===b.resolution&&a.consent===true&&b.consent===true;
}
/** Server-owned prompt/workflow changes must not invalidate a user's retry. */
export function matchesGangnamStyleOptions(previous:unknown,next:unknown):boolean{
 if(!previous||typeof previous!=='object'||Array.isArray(previous)||!next||typeof next!=='object'||Array.isArray(next))return false;
 const a=previous as Record<string,unknown>,b=next as Record<string,unknown>,left=a.photos,right=b.photos;
 return a.template==='gangnam-style'&&b.template==='gangnam-style'&&a.consent===true&&b.consent===true
  &&a.mode===b.mode&&a.aspect===b.aspect&&a.resolution===b.resolution
  &&Array.isArray(left)&&Array.isArray(right)&&left.length===right.length&&left.every((photo,index)=>typeof photo==='string'&&photo===right[index]);
}
export function matchesTrendVideoOptions(previous:unknown,next:unknown):boolean{
 if(!previous||typeof previous!=='object'||Array.isArray(previous)||!next||typeof next!=='object'||Array.isArray(next))return false;
 const a=previous as Record<string,unknown>,b=next as Record<string,unknown>;
 const left=getTrendVideoTemplate(a.trendEffect,a.trendVariant),right=getTrendVideoTemplate(b.trendEffect,b.trendVariant);
 return a.template==='flyingcar'&&b.template==='flyingcar'&&!!left&&!!right
  &&left.effectId===right.effectId&&left.variant===right.variant
  &&typeof a.photo==='string'&&a.photo===b.photo&&a.consent===true&&b.consent===true;
}
function matchesReservation(job:Job,kind:string,serialized:string):boolean{
 if(job.kind!==kind)return false;
 if(job.payload===serialized)return true;
 if(kind!=='video')return false;
 const previous=JSON.parse(job.payload),next=JSON.parse(serialized);
 if(previous.template==='huss-huss-huss'||next.template==='huss-huss-huss')return matchesHussOptions(previous,next);
 // Match only public choices, preserving the original frozen workflow and debit across releases.
 if('trendEffect' in previous||'trendEffect' in next)return matchesTrendVideoOptions(previous,next);
 // Applies to both the initial read and a concurrent reservation winning INSERT.
 if(previous.template==='gangnam-style'||next.template==='gangnam-style')return matchesGangnamStyleOptions(previous,next);
 // Ozil's model, provider and reference settings are server-owned. A retry
 // keeps its original reservation even after those defaults change.
 if(previous.template==='ozil-goal'||next.template==='ozil-goal')return previous.template==='ozil-goal'&&next.template==='ozil-goal'&&previous.photo===next.photo&&previous.consent===true&&next.consent===true;
 // Provider routing is server-owned metadata, not part of the user's options.
 // A retry across a provider rollout must keep its original task and debit.
 const options=(value:string)=>JSON.stringify(JSON.parse(value),(key,value)=>key==='provider'?undefined:value);
 return options(job.payload)===options(serialized);
}
export async function reserveGeneration(db:D1Database,userId:string,key:string,kind:string,payload:unknown,cost:number,unavailableReason?:string):Promise<Job>{
 const serialized=JSON.stringify(payload);const previous=await db.prepare('SELECT * FROM generations WHERE user_id=? AND idempotency_key=?').bind(userId,key).first<Job>();
 if(previous){if(!matchesReservation(previous,kind,serialized))throw new ApiError(409,'This request identifier was already used for different options.');return previous;}
 // A service pause rejects only new debits; retries still recover their saved job.
 if(unavailableReason)throw new ApiError(503,unavailableReason);
 const id=crypto.randomUUID();try{await db.prepare('INSERT INTO generations(id,user_id,idempotency_key,kind,payload,cost) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,idempotency_key) DO NOTHING').bind(id,userId,key,kind,serialized,cost).run();}catch(e){if(String(e).includes('insufficient_credits'))throw new ApiError(402,'Not enough credits. Please purchase a credit pack.');throw e;}
 const job=await db.prepare('SELECT * FROM generations WHERE user_id=? AND idempotency_key=?').bind(userId,key).first<Job>();if(!job)throw new ApiError(503,'Could not reserve credits.');if(!matchesReservation(job,kind,serialized))throw new ApiError(409,'Request identifier conflicts with an earlier generation.');return job;
}
export type JobFence = { owner:string; stage:string };
export async function refundGeneration(db:D1Database,id:string,status:'failed'|'cancelled',error:string,fence?:JobFence):Promise<void>{
 const condition=fence?' AND lease_owner=? AND stage=? AND lease_until>unixepoch()':'';
 const args=fence?[fence.owner,fence.stage]:[];
 await db.batch([
  db.prepare("UPDATE generations SET status=?,error=?,stage='terminal' WHERE id=? AND status NOT IN('completed','failed','cancelled')"+condition).bind(status,error,id,...args),
  db.prepare("INSERT INTO credit_ledger(id,user_id,amount,kind,reference_id) SELECT id||':refund',user_id,cost,'refund',id FROM generations WHERE id=? AND status IN('failed','cancelled')"+(fence?' AND lease_owner=?':'')+" ON CONFLICT(kind,reference_id) DO NOTHING").bind(id,...(fence?[fence.owner]:[]))
 ]);
 if(fence)fence.stage='terminal';
}
