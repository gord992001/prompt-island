import {json,fail,user,db,error} from '@/lib/works';
import {deleteImages} from '@/lib/image-store';

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){
 try{
  const identity=await user(request,true);
  const {id}=await params;
  const database=db();
  const removed=await database.prepare('DELETE FROM works WHERE id=? AND owner=? RETURNING image_key,second_image_key')
   .bind(id,identity.userId).first();
  if(removed){
   const keys=[removed.image_key,removed.second_image_key].filter((key):key is string=>typeof key==='string');
   await deleteImages(keys).catch(()=>console.error('Could not clean up unpublished images'));
  }else{
   const remaining=await database.prepare('SELECT owner FROM works WHERE id=?').bind(id).first();
   if(remaining&&remaining.owner!==identity.userId)throw error('無權刪除此作品。',403);
  }
  return json({ok:true});
 }catch(e){return fail(e);}
}

