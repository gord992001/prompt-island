import {db,bucket,error,fail} from '@/lib/works';
export async function GET(r:Request,{params}:{params:Promise<{id:string}>}){try{const {id}=await params;const row=await db().prepare('SELECT image_key,second_image_key FROM works WHERE id=?').bind(id).first();if(!row)throw error('圖片已取消公開或不存在。',404);const index=new URL(r.url).searchParams.get('index');
const key=index==='2'?row.second_image_key:row.image_key;
if(typeof key!=='string')throw error('圖片不存在。',404);
const f=await bucket().get(key);if(!f)throw error('圖片不存在。',404);return new Response(f.body,{headers:{'Content-Type':f.httpMetadata?.contentType||'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}catch(e){return fail(e)}}
