import {json,fail,user,db,bucket,error,limitedJson} from '@/lib/works';

export async function GET(request:Request){
 try{
  const url=new URL(request.url);
  const mine=url.searchParams.get('mine')==='1';
  const identity=mine?await user(request):null;
  const offset=Math.max(0,Math.min(100000,Number(url.searchParams.get('offset'))||0));
  const fields='id,author,title,prompt,model,category,created_at,second_image_key IS NOT NULL AS "hasSecondImage"';
  const rows=identity
   ? await db().prepare(`SELECT ${fields} FROM works WHERE owner=? ORDER BY created_at DESC LIMIT 49 OFFSET ?`).bind(identity.userId,offset).all()
   : await db().prepare(`SELECT ${fields} FROM works ORDER BY created_at DESC LIMIT 49 OFFSET ?`).bind(offset).all();
  return json({works:rows.results.slice(0,48),hasMore:rows.results.length>48});
 }catch(e){return fail(e);}
}

function decodeImage(image:unknown){
 const match=typeof image==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(image);
 if(!match)throw error('請使用 JPG、PNG、WebP 或 GIF 圖片。');
 let bytes:Uint8Array;
 try{bytes=Uint8Array.from(atob(match[2]),character=>character.charCodeAt(0));}
 catch{throw error('圖片內容與格式不符。');}
 if(bytes.length>3200000||bytes.length<16)throw error('圖片大小不符合限制。');
 const format=match[1];
 const valid=format==='jpeg'?bytes[0]===255&&bytes[1]===216
  :format==='png'?bytes[0]===137&&bytes[1]===80
  :format==='gif'?['GIF87a','GIF89a'].includes(new TextDecoder().decode(bytes.slice(0,6)))
  :new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';
 if(!valid)throw error('圖片內容與格式不符。');
 return {bytes,contentType:'image/'+format};
}

export async function POST(request:Request){
 try{
  const identity=await user(request,true);
  const body=await limitedJson(request);
  if(!body||!/^[a-f0-9-]{36}$/.test(body.id)||typeof body.title!=='string'||!body.title.trim()||body.title.length>100||
   typeof body.prompt!=='string'||!body.prompt.trim()||body.prompt.length>12000||
   typeof body.model!=='string'||body.model.length>60||!['攝影','插畫','3D','設計','其他'].includes(body.category)){
   throw error('請確認作品名稱與提示詞。');
  }
  const images=[decodeImage(body.image)];
  if(body.secondImage!==undefined)images.push(decodeImage(body.secondImage));

  const database=db();
  const old=await database.prepare('SELECT owner,image_key,second_image_key FROM works WHERE id=?').bind(body.id).first();
  if(old&&old.owner!==identity.userId)throw error('無權修改此作品。',403);
  if(body.updateOnly===true&&!old)throw error('作品已取消公開，請重新整理收藏室。',409);
  if(!old){
   const count=await database.prepare('SELECT count(*) AS n FROM works WHERE owner=?').bind(identity.userId).first();
   if(Number(count?.n)>=200)throw error('每個帳號最多公開 200 筆作品。');
  }

  const storage=bucket();
  const keys=images.map(()=>`public/${body.id}/${crypto.randomUUID()}`);
  const [firstKey,secondKey=null]=keys;
  const fields=[identity.displayName.slice(0,100),body.title.trim(),body.prompt,body.model,body.category,firstKey,secondKey];
  try{
   for(const [index,image] of images.entries()){
    await storage.put(keys[index],image.bytes,{httpMetadata:{contentType:image.contentType}});
   }
   const saved=old
    ? await database.prepare('UPDATE works SET author=?,title=?,prompt=?,model=?,category=?,image_key=?,second_image_key=? WHERE id=? AND owner=? AND image_key=?')
      .bind(...fields,body.id,identity.userId,old.image_key).run()
    : await database.prepare('INSERT INTO works(id,owner,author,title,prompt,model,category,image_key,second_image_key,created_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .bind(body.id,identity.userId,...fields,Date.now()).run();
   if(saved.meta.changes!==1)throw error('作品的公開狀態已更新，請重新整理後再試。',409);
  }catch(e){
   await storage.delete(keys).catch(()=>console.error('Could not clean up staged images'));
   throw e;
  }
  if(old){
   const previousKeys=[old.image_key,old.second_image_key].filter((key):key is string=>typeof key==='string');
   await storage.delete(previousKeys).catch(()=>console.error('Could not clean up replaced images'));
  }
  return json({ok:true});
 }catch(e){return fail(e);}
}
