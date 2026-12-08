import {env} from 'cloudflare:workers';
import {verifyGoogleToken} from './google-auth';
export const json=(d:unknown,status=200)=>Response.json(d,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export const fail=(e:unknown)=>{
 if(e instanceof Error&&'status' in e&&typeof e.status==='number')return json({error:e.message},e.status);
 return json({error:'服務暫時無法使用，請稍後再試。'},500);
};
export const error=(message:string,status=400)=>Object.assign(Error(message),{status});
export async function user(r:Request,write=false){
 if(write&&r.headers.get('origin')!==new URL(r.url).origin)throw error('不允許跨網站操作。',403);
 const t=r.headers.get('authorization');if(!t?.startsWith('Bearer ')||t.length>10000)throw error('請先使用 Google 登入。',401);
 try{return await verifyGoogleToken(t.slice(7),'price-island','')}catch{throw error('登入已過期，請重新登入。',401)}
}
export const db=()=>{if(!env.DB)throw error('公開作品資料庫尚未就緒。',503);return env.DB};
export const bucket=()=>{if(!env.BUCKET)throw error('公開圖片儲存空間尚未就緒。',503);return env.BUCKET};
export async function limitedJson(r:Request){if(!r.headers.get('content-type')?.startsWith('application/json'))throw error('資料格式錯誤。',415);const reader=r.body?.getReader();if(!reader)throw error('缺少作品內容。');let size=0;const parts=[];try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4500000){await reader.cancel();throw error('圖片過大，請使用較小的圖片。',413)}parts.push(value)}}finally{reader.releaseLock()}const all=new Uint8Array(size);let i=0;for(const p of parts){all.set(p,i);i+=p.length}try{return JSON.parse(new TextDecoder().decode(all))}catch{throw error('資料格式錯誤。')}}
