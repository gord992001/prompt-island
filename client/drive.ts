let accessToken='',expires=0;
export function setDriveToken(t:string){accessToken=t;expires=Date.now()+50*60*1000}
export function clearDriveToken(){accessToken='';expires=0}
export function driveReady(){return !!accessToken&&Date.now()<expires}
async function req(url:string,options:RequestInit={}){if(!driveReady())throw Error('請按「連接 Google Drive」重新授權個人雲端。');const r=await fetch(url,{...options,headers:{...options.headers,Authorization:'Bearer '+accessToken},credentials:'omit',cache:'no-store'});if(!r.ok)throw Error(r.status===401?'Google Drive 授權已過期，請重新連接。':r.status===403?'無法存取 Google Drive，請確認已勾選雲端授權。':'Google Drive 讀寫失敗，請稍後再試。');return r}
const BASE='https://www.googleapis.com/drive/v3/files';
export type Work={id:string;fileId?:string;title:string;prompt:string;model:string;category:string;image:string;secondImage?:string;hasSecondImage?:boolean;created_at:number;author?:string};
type DriveFile={id:string};
type DriveFilePage={files?:DriveFile[];nextPageToken?:string};

export async function listWorks():Promise<Work[]>{
 const files:DriveFile[]=[];
 let next:string|undefined;
 do{
  const q=new URLSearchParams({spaces:'appDataFolder',q:"trashed=false and appProperties has { key='promptIsland' and value='work-v1' }",fields:'nextPageToken,files(id)',pageSize:'100'});
  if(next)q.set('pageToken',next);
  const page:DriveFilePage=await(await req(BASE+'?'+q)).json();
  files.push(...(page.files??[]));
  next=page.nextPageToken;
  if(files.length>200)throw Error('作品超過 200 筆，請先整理 Drive 收藏。');
 }while(next);

 const results:Work[]=[];
 for(let i=0;i<files.length;i+=4){
  const batch=await Promise.all(files.slice(i,i+4).map(async file=>{
   const work:(Work&{schema:number})|null=await(await req(BASE+'/'+file.id+'?alt=media')).json();
   if(work?.schema!==1||typeof work.id!=='string'||typeof work.prompt!=='string'||typeof work.title!=='string'||
      typeof work.image!=='string'||!/^data:image\/(jpeg|png|webp|gif);base64,/.test(work.image)){
    throw Error('部分 Drive 作品格式不相容，未完成載入。');
   }
   return {...work,fileId:file.id};
  }));
  results.push(...batch);
 }
 return results.sort((a,b)=>b.created_at-a.created_at);
}
export async function saveWork(w:Work){const boundary='promptisland'+crypto.randomUUID();const meta={name:'prompt-island-'+w.id+'.json',mimeType:'application/json',parents:['appDataFolder'],appProperties:{promptIsland:'work-v1'}};const content=JSON.stringify({...w,schema:1});const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+content+'\r\n--'+boundary+'--';const d:DriveFile=await(await req('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})).json();return {...w,fileId:d.id}}
export async function updateWork(work:Work){
 if(!work.fileId)throw Error('找不到 Drive 檔案。');
 const url='https://www.googleapis.com/upload/drive/v3/files/'+encodeURIComponent(work.fileId)+'?uploadType=media';
 await req(url,{
  method:'PATCH',
  headers:{'Content-Type':'application/json'},
  body:JSON.stringify({...work,schema:1}),
 });
 return work;
}
export async function removeWork(w:Work){if(!w.fileId)throw Error('找不到 Drive 檔案。');await req(BASE+'/'+encodeURIComponent(w.fileId),{method:'DELETE'})}
