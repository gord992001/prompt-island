'use client';
import {useState,useEffect,useRef,useCallback,type ComponentProps} from 'react';
import Link from 'next/link';
import {FirebaseError,initializeApp,getApps} from 'firebase/app';
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged,setPersistence,browserSessionPersistence,type User} from 'firebase/auth';
import config from '@/client/firebase-web-config.json';
import {driveReady,setDriveToken,clearDriveToken,listWorks,saveWork,updateWork,removeWork,type Work} from '@/client/drive';
import {Search,Plus,ArrowUpRight,ArrowRight,X,Copy,Check,Globe,Lock,Cloud,LogOut,ImagePlus,SlidersHorizontal,Trash2,RefreshCw,Sparkles,ChevronDown,Grid2X2} from 'lucide-react';
const categories=['全部','攝影','插畫','3D','設計','其他'];
const demos:Work[]=[
{id:'demo-1',title:'在日光裡，慢一點',prompt:'A sunlit Mediterranean courtyard, warm terracotta walls, a single olive tree casting delicate shadows, cinematic still, natural light, soft grain, quiet summer afternoon, editorial photography, 35mm lens.',model:'Midjourney',category:'攝影',image:'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85',created_at:0,author:'提示島範例'},
{id:'demo-2',title:'森林裡的小小世界',prompt:'A tiny whimsical cottage tucked inside a lush mossy forest, oversized leaves, soft morning mist, storybook illustration, delicate botanical details, muted sage green and warm cream palette, peaceful atmosphere.',model:'DALL·E',category:'插畫',image:'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=85',created_at:0,author:'提示島範例'},
{id:'demo-3',title:'把海浪裝進夢裡',prompt:'An aerial view of turquoise ocean waves meeting a pale sandy shore, organic textures, minimal composition, warm sunlight, fine art photography, soothing blue tones, subtle film grain, high detail.',model:'Gemini',category:'攝影',image:'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=900&q=85',created_at:0,author:'提示島範例'},
{id:'demo-4',title:'一場關於花的練習',prompt:'A sculptural arrangement of delicate flowers, muted peach and butter yellow petals, soft diffused studio light, tactile paper texture, Japanese minimalism, generous negative space, editorial still life.',model:'Stable Diffusion',category:'設計',image:'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=900&q=85',created_at:0,author:'提示島範例'},
{id:'demo-5',title:'山的另一邊',prompt:'Layers of blue mountains fading into the morning mist, minimalist landscape, cinematic composition, atmospheric perspective, analogue film aesthetic, dreamy soft light, peaceful and expansive.',model:'Midjourney',category:'攝影',image:'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=85',created_at:0,author:'提示島範例'},
{id:'demo-6',title:'日常，值得收藏',prompt:'A warm ceramic coffee cup on a sunlit wooden table, afternoon shadows, cozy lifestyle photography, subtle grain, earthy tones, intentional simplicity, shot on Kodak Portra 400.',model:'ChatGPT',category:'攝影',image:'https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=900&q=85',created_at:0,author:'提示島範例'}];
type WorksPage={works:(Omit<Work,'image'|'hasSecondImage'>&{hasSecondImage?:boolean|0|1})[];hasMore:boolean};

function getSiteAuth(){return getAuth(getApps()[0]||initializeApp(config));}
function errorMessage(value:unknown,fallback='連線失敗。'){return value instanceof Error?value.message:fallback;}

async function api<T=unknown>(path:string,options:RequestInit={}):Promise<T>{
 const token=await getSiteAuth().currentUser?.getIdToken();
 const response=await fetch(path,{...options,headers:{...options.headers,...(token?{Authorization:'Bearer '+token}:{})}});
 if(!response.ok){
  const body:unknown=await response.json().catch(()=>null);
  throw Error(body&&typeof body==='object'&&'error' in body&&typeof body.error==='string'?body.error:'連線失敗。');
 }
 return response.json();
}

function galleryWorks(page:WorksPage):Work[]{
 return page.works.map(work=>({...work,image:'',hasSecondImage:Boolean(work.hasSecondImage)}));
}

function WorkImage({alt,...props}:ComponentProps<'img'>&{alt:string}){
 // Keep direct URLs for remote examples, private data URLs and animated uploads.
 // eslint-disable-next-line @next/next/no-img-element
 return <img {...props} alt={alt}/>;
}
export default function Home(){
 const [user,setUser]=useState<User|null>(null),[connected,setConnected]=useState(false),[view,setView]=useState('explore'),[filter,setFilter]=useState('全部'),[modelFilter,setModelFilter]=useState('全部模型'),[query,setQuery]=useState(''),[sort,setSort]=useState('new'),[publicWorks,setPublicWorks]=useState<Work[]>([]),[mine,setMine]=useState<Work[]>([]),[publicIDs,setPublicIDs]=useState<Set<string>>(new Set()),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState(''),[modal,setModal]=useState(false),[editing,setEditing]=useState<Work|null>(null),[selected,setSelected]=useState<Work|null>(null),[images,setImages]=useState<string[]>([]),[processingImages,setProcessingImages]=useState(false),[title,setTitle]=useState(''),[prompt,setPrompt]=useState(''),[model,setModel]=useState('ChatGPT'),[category,setCategory]=useState('攝影'),[publish,setPublish]=useState(false),[copied,setCopied]=useState(''),[more,setMore]=useState(false),[info,setInfo]=useState(false);
 const fileRef=useRef<HTMLInputElement>(null),session=useRef(0),imageUpload=useRef(false);
 const accountId=useRef<string|undefined>(undefined);
 const [migrationMode,setMigrationMode]=useState(false);

 async function loadPublic(append=false){
  setLoading(true);
  try{
   const page=await api<WorksPage>('/api/works?offset='+(append?publicWorks.length:0));
   const works=galleryWorks(page);
   setPublicWorks(old=>append?[...old,...works]:works);
   setMore(page.hasMore);
  }catch(e){setError(errorMessage(e));}
  finally{setLoading(false);}
 }

 async function loadMine(){
  const generation=session.current;
  setLoading(true);
  try{
   const [data,firstPage]=await Promise.all([listWorks(),api<WorksPage>('/api/works?mine=1')]);
   const works=[...firstPage.works];
   let hasMore=firstPage.hasMore;
   while(hasMore&&works.length<200){
    const page=await api<WorksPage>('/api/works?mine=1&offset='+works.length);
    works.push(...page.works);
    hasMore=page.hasMore&&page.works.length>0;
   }
   if(generation!==session.current)return;
   setMine(data);
   setPublicIDs(new Set(works.map(work=>work.id)));
  }catch(e){if(generation===session.current)setError(errorMessage(e));}
  finally{if(generation===session.current)setLoading(false);}
 }

 const syncAccount=useCallback((currentUser:User|null)=>{
  if(currentUser?.uid!==accountId.current){
   accountId.current=currentUser?.uid;
   session.current++;
   clearDriveToken();
   setConnected(false);
   setMine([]);
   setPublicIDs(new Set());
  }
  setUser(currentUser);
 },[]);

 useEffect(()=>{
  const auth=getSiteAuth();
  void setPersistence(auth,browserSessionPersistence).catch(()=>{});
  const stop=onAuthStateChanged(auth,syncAccount);

  const controller=new AbortController();
  void api<WorksPage>('/api/works?offset=0',{signal:controller.signal})
   .then(page=>{
    if(controller.signal.aborted)return;
    setPublicWorks(galleryWorks(page));
    setMore(page.hasMore);
   })
   .catch(e=>{if(!controller.signal.aborted)setError(errorMessage(e));})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>{controller.abort();stop();};
 },[syncAccount]);
 useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(t)}},[notice]);
 useEffect(()=>{setMigrationMode(new URLSearchParams(window.location.search).get('import')==='1')},[]);
 async function login(){setError('');setBusy(true);try{const p=new GoogleAuthProvider();p.addScope('https://www.googleapis.com/auth/drive.appdata');p.setCustomParameters({prompt:'select_account'});const result=await signInWithPopup(getSiteAuth(),p),c=GoogleAuthProvider.credentialFromResult(result);if(!c?.accessToken)throw Error('Google 未提供 Drive 授權，請重新連接。');syncAccount(result.user);setDriveToken(c.accessToken);setConnected(true);await loadMine();setNotice('已連接你的 Google Drive')}catch(e){const code=e instanceof FirebaseError?e.code:undefined;setError(code==='auth/unauthorized-domain'?'新網站尚待加入 Firebase 授權網域，Google 登入暫時無法使用。':code==='auth/popup-closed-by-user'?'已取消登入。':code==='auth/popup-blocked'?'請允許開啟 Google 登入視窗。':errorMessage(e,'無法登入，請稍後再試。'))}finally{setBusy(false)}}
 async function importPublicWorks(){setBusy(true);setError('');try{let count=0;for(let i=0;i<21;i++){const result=await api<{imported:boolean;remaining:number}>('/api/migration',{method:'POST'});if(result.imported)count++;setNotice(`已搬移 ${count} 筆公開作品，剩餘 ${result.remaining} 筆`);if(result.remaining===0)break;}await loadPublic();await loadMine();setNotice(`已搬移 ${count} 筆公開作品`)}catch(e){setError(errorMessage(e,'公開作品搬移失敗。'))}finally{setBusy(false)}}
 async function logout(){session.current++;await signOut(getSiteAuth());clearDriveToken();setConnected(false);setMine([]);setPublicIDs(new Set());setSelected(null);setView('explore')}
 function add(){
  if(busy||imageUpload.current)return;
  if(!connected||!driveReady()){
   setView('mine');
   if(user)setError('請先連接 Google Drive，再新增作品。');
   return;
  }
  setEditing(null);
  setImages([]);
  setTitle('');
  setPrompt('');
  setPublish(false);
  setError('');
  setModal(true);
 }

 function editWork(work:Work){
  if(busy||imageUpload.current)return;
  if(!connected||!driveReady()){
   setError('請先連接 Google Drive，再編輯作品。');
   return;
  }
  setEditing(work);
  setImages(work.secondImage?[work.image,work.secondImage]:[work.image]);
  setTitle(work.title);
  setPrompt(work.prompt);
  setModel(work.model);
  setCategory(work.category);
  setPublish(publicIDs.has(work.id));
  setError('');
  setModal(true);
 }
 const imageFiles=useCallback(async (files:ArrayLike<File>|null)=>{
  const selectedFiles=Array.from(files??[]);
  if(!selectedFiles.length||imageUpload.current||busy)return;
  if(images.length+selectedFiles.length>2){setError('每筆作品最多上傳兩張圖片。');return;}
  if(selectedFiles.some(file=>!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))){
   setError('請選擇 JPG、PNG、WebP 或 GIF 圖片。');return;
  }
  if(selectedFiles.some(file=>file.size>20000000)){setError('每張原始圖片請小於 20 MB。');return;}
  imageUpload.current=true;
  setProcessingImages(true);
  setError('');
  try{
   const uploaded=[];
   for(const file of selectedFiles){
    if(file.type==='image/gif'){
     if(file.size>3000000)throw Error('GIF 請小於 3 MB，以保留原始動畫。');
     const signature=new TextDecoder().decode(await file.slice(0,6).arrayBuffer());
     if(!['GIF87a','GIF89a'].includes(signature))throw Error('GIF 圖片格式不正確。');
     const data=await new Promise<string>((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('無法讀取 GIF。'));
      reader.onerror=()=>reject(Error('無法讀取 GIF。'));
      reader.readAsDataURL(file);
     });
     uploaded.push(data);
     continue;
    }
    const bitmap=await createImageBitmap(file);
    const scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    try{
     const context=canvas.getContext('2d');
     if(!context)throw Error('無法讀取圖片。');
     context.fillStyle='#fff';
     context.fillRect(0,0,canvas.width,canvas.height);
     context.drawImage(bitmap,0,0,canvas.width,canvas.height);
     uploaded.push(canvas.toDataURL('image/jpeg',0.88));
    }finally{bitmap.close();}
   }
   const next=[...images,...uploaded];
   if(next.some(image=>image.length>4200000)||next.reduce((sum,image)=>sum+image.length,0)>4400000){
    throw Error('圖片合計過大，請縮小後再上傳。');
   }
   setImages(next);
   setTitle(current=>current||selectedFiles[0].name.replace(/\.[^.]+$/,'').slice(0,100));
  }catch(e){setError(e instanceof Error?e.message:'無法讀取圖片。');}
  finally{imageUpload.current=false;setProcessingImages(false);}
 },[busy,images]);

 useEffect(()=>{
  if(!modal)return;
  function pasteImages(event:ClipboardEvent){
   const clipboard=event.clipboardData;
   if(!clipboard)return;
   const files=Array.from(clipboard.files).filter(file=>file.type.startsWith('image/'));
   if(!files.length){
    for(const item of Array.from(clipboard.items)){
     if(item.kind!=='file'||!item.type.startsWith('image/'))continue;
     const file=item.getAsFile();
     if(file)files.push(file);
    }
   }
   if(!files.length)return;
   event.preventDefault();
   void imageFiles(files);
  }
  document.addEventListener('paste',pasteImages);
  return ()=>document.removeEventListener('paste',pasteImages);
 },[modal,imageFiles]);

 async function submit(event:React.FormEvent){
  event.preventDefault();
  if(imageUpload.current||busy)return;
  if(!images.length){setError('請先選擇圖片。');return;}
  if(!title.trim()||!prompt.trim()){setError('請填寫作品名稱與提示詞。');return;}
  setBusy(true);
  setError('');
  const auth=getSiteAuth();
  const uid=auth.currentUser?.uid;
  try{
   if(!editing&&mine.length>=200)throw Error('目前最多收藏 200 筆作品。');
   const draft={
    id:editing?.id??crypto.randomUUID(),
    fileId:editing?.fileId,
    title:title.trim(),
    prompt:prompt.trim(),
    model,category,
    image:images[0],
    secondImage:images[1],
    created_at:editing?.created_at??Date.now(),
   };
   const work=editing?await updateWork(draft):await saveWork(draft);
   if(auth.currentUser?.uid!==uid)return;
   setMine(current=>editing?current.map(item=>item.id===work.id?work:item):[work,...current]);
   setModal(false);
   setView('mine');
   if(publish){
    try{
     await api('/api/works',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...work,updateOnly:!!editing}),
     });
     setPublicIDs(current=>new Set([...current,work.id]));
     await loadPublic();
     setNotice(editing?'已儲存並更新公開作品':'已存入你的 Drive，並公開作品');
    }catch(e){
     const message=e instanceof Error?e.message:'請稍後再試。';
     setError(editing?'已存入 Drive，但公開版本未更新。可重新編輯並儲存以重試。 '+message:'已存入 Drive，但公開失敗：'+message);
    }
   }else setNotice(editing?'已儲存修改':'已私密收藏到你的 Google Drive');
  }catch(e){setError(e instanceof Error?e.message:'無法儲存作品。');}
  finally{setBusy(false);}
 }
 async function visibility(w:Work){setBusy(true);try{if(publicIDs.has(w.id)){await api('/api/works/'+w.id,{method:'DELETE'});setPublicIDs(old=>{const s=new Set(old);s.delete(w.id);return s});setNotice('已取消公開，Drive 收藏仍保留')}else{if(!confirm('公開後，任何訪客都能看到並複製這張圖片與完整提示詞。確定公開？'))return;await api('/api/works',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(w)});setPublicIDs(old=>new Set([...old,w.id]));setNotice('作品已公開')}await loadPublic()}catch(e){setError(errorMessage(e))}finally{setBusy(false)}}
 async function remove(w:Work){if(!confirm('確定永久刪除此作品？Drive 檔案與公開副本都會移除。'))return;setBusy(true);try{await api('/api/works/'+w.id,{method:'DELETE'});await removeWork(w);setMine(old=>old.filter(x=>x.id!==w.id));setPublicIDs(old=>{const s=new Set(old);s.delete(w.id);return s});setSelected(null);await loadPublic();setNotice('作品已刪除')}catch(e){setError(errorMessage(e)+' 若公開副本已移除，Drive 原檔仍可重新整理後確認。')}finally{setBusy(false)}}
 async function copy(w:Work){try{await navigator.clipboard.writeText(w.prompt);setCopied(w.id);setTimeout(()=>setCopied(''),1800)}catch{setError('無法自動複製，請在作品詳情中選取提示詞。')}}
 const samples=view==='explore'&&!loading&&publicWorks.length===0;
 const source=view==='mine'?mine:samples?demos:publicWorks;
 const visible=source.filter(w=>(filter==='全部'||w.category===filter)&&(modelFilter==='全部模型'||w.model===modelFilter)&&(!query||(w.title+' '+w.prompt+' '+w.author).toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>sort==='old'?a.created_at-b.created_at:b.created_at-a.created_at);
 return <><header className="topbar"><Link className="brand" href="/" onNavigate={()=>{setView('explore');setFilter('全部');}} aria-label="提示島首頁"><span className="brand-icon">✳</span><strong>提示島<span>PROMPT ISLAND</span></strong></Link><nav><button className={view==='explore'?'active':''} onClick={()=>{setView('explore');setFilter('全部')}}>探索靈感</button><button className={view==='mine'?'active':''} onClick={()=>{setView('mine');setFilter('全部')}}>我的收藏室</button></nav><div className="top-actions">{migrationMode&&user&&<button disabled={busy} onClick={importPublicWorks}>搬移公開作品</button>}{user?<><button className="user" onClick={()=>setInfo(true)}><span className="avatar">{user.displayName?.[0]||'U'}</span><span>{user.displayName?.split(' ')[0]}</span></button><button className="icon-btn" aria-label="登出" onClick={logout}><LogOut size={17}/></button></>:<button className="login" disabled={busy} onClick={login}><span className="google">G</span>Google 登入</button>}<button className={"primary add"+(user?"":" guest-add")} onClick={add}><Plus size={17}/>{user?"新增作品":"請登入以新增作品"}</button></div></header>
 <main><section className="hero"><div className="hero-content"><div className="eyebrow"><span/> A HOME FOR YOUR IDEAS</div><h1>{view==='explore'?<>每一個好畫面，<br/>都有一句<span>好提示。</span></>:<>把靈感留下，<br/>讓創作<span>繼續發生。</span></>}</h1><p>{view==='explore'?'收藏提示詞，記錄創作的可能。':'這裡是你的個人靈感資料庫。'}<br/>{view==='explore'?'從一張圖片出發，找到下一次靈感。':'作品存放在自己的 Google Drive，由你決定是否分享。'}</p><div className="hero-buttons"><button className="primary" onClick={add}>收藏我的靈感<ArrowUpRight size={17}/></button><button className="text-btn" onClick={()=>setInfo(true)}>你的創作，由你保管<ArrowRight size={16}/></button></div><div className="privacy-note"><Cloud size={15}/><span>個人雲端儲存</span><i/>預設私密・自由分享</div></div><div className="hero-art" aria-hidden="true"><div className="orb"/><div className="small-star">✳</div><div className="art-card back"><WorkImage src={demos[3].image} alt=""/></div><div className="art-card front"><WorkImage src={demos[2].image} alt=""/><div><span>一點想像，無限可能。</span><span className="art-tag">THE NEXT IDEA ↗</span></div></div><div className="floating"><Sparkles size={16}/><span>讓靈感，有地方停靠。</span></div><div className="cross">＋</div></div></section>
 <section className="gallery-section"><div className="section-heading"><div><div className="section-eyebrow">{view==='explore'?'THE COMMUNITY GALLERY':'YOUR PRIVATE SPACE'}</div><h2>{view==='explore'?'靈感公開展':'我的收藏室'}<span>{view==='mine'?mine.length:publicWorks.length}</span></h2></div><span className="section-caption">{view==='explore'?'看看別人的想像，打開自己的可能。':connected?'已連接 Google Drive':'連接雲端，找回你的每一次創作。'}</span></div>
 <div className="toolbar"><div className="search"><Search size={17}/><input aria-label="搜尋作品與提示詞" placeholder="搜尋靈感、提示詞、創作者…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button className="icon-btn" aria-label="清除搜尋" onClick={()=>setQuery('')}><X size={15}/></button>}</div><div className="select"><SlidersHorizontal size={15}/><select aria-label="依模型篩選" value={modelFilter} onChange={e=>setModelFilter(e.target.value)}>{['全部模型','ChatGPT','Midjourney','Gemini','DALL·E','Stable Diffusion','其他'].map(m=><option key={m}>{m}</option>)}</select></div><div className="select"><select aria-label="排序作品" value={sort} onChange={e=>setSort(e.target.value)}><option value="new">最新收藏</option><option value="old">最早收藏</option></select></div>{view==='mine'&&connected&&<button className="icon-btn" aria-label="重新載入 Drive" disabled={busy||loading} onClick={loadMine}><RefreshCw size={17}/></button>}</div>
 <div className="filter-row"><div className="filters">{categories.map(c=><button className={filter===c?'on':''} key={c} onClick={()=>setFilter(c)}>{c==='全部'&&<Grid2X2 size={14}/>} {c}</button>)}</div><span>{visible.length} 個{samples?'範例':'作品'}</span></div>
 {error&&<div className="error" role="alert"><span>{error}</span><button className="icon-btn" aria-label="關閉錯誤訊息" onClick={()=>setError('')}><X size={17}/></button></div>}
 {view==='mine'&&!connected?<div className="empty"><div className="empty-icon"><Cloud size={36}/></div><h3>給你的靈感，一個自己的家。</h3><p>使用 Google 登入，將圖片與提示詞存入自己的 Drive。<br/>收藏預設為私密，你可以隨時選擇公開。</p><button className="primary" disabled={busy} onClick={login}><span>G</span>{busy?'連接中…':'連接 Google Drive'}<ArrowUpRight size={16}/></button></div>:<>{samples&&<div className="sample-note"><Sparkles size={14}/><span>還沒有公開作品。以下為版面與提示詞範例，圖片採用 Unsplash 攝影素材，並非這些提示詞的生成結果。</span></div>}{loading?<div className="empty"><RefreshCw className="spin"/><p>正在載入靈感…</p></div>:visible.length?<div className="masonry">{visible.map((w,i)=><article className="work-card" key={w.id}><button className={'image-button image-'+i%3} onClick={()=>setSelected(w)} aria-label={'查看'+w.title}><WorkImage src={view==='mine'||samples?w.image:'/api/works/'+w.id+'/image'} alt={w.title} loading="lazy"/><span className="image-category">{w.category}</span><span className="image-open"><ArrowUpRight size={19}/></span></button><div className="card-body"><div className="card-top"><span className="model-tag">{w.model}</span>{view==='mine'?<span className="status">{publicIDs.has(w.id)?<><Globe size={12}/>公開</>:<><Lock size={12}/>私密</>}</span>:samples?<span className="sample-label">範例</span>:<Globe size={13}/>}</div><button className="title-btn" onClick={()=>setSelected(w)}><h3>{w.title}</h3></button><p className="prompt-excerpt">{w.prompt}</p><div className="card-footer"><span className="author"><span className="author-avatar">{view==='mine'?user?.displayName?.[0]||'我':w.author?.[0]||'創'}</span>{view==='mine'?'我的創作':w.author||'創作者'}</span><button className="copy-btn" aria-label="複製提示詞" onClick={()=>copy(w)}>{copied===w.id?<Check size={14}/>:<Copy size={14}/>}<span>{copied===w.id?'已複製':'複製'}</span></button></div>{view==='mine'&&<div className="manage"><button disabled={busy} onClick={()=>editWork(w)}>編輯作品</button><button disabled={busy} onClick={()=>visibility(w)}>{publicIDs.has(w.id)?<Lock size={13}/>:<Globe size={13}/>} {publicIDs.has(w.id)?'取消公開':'公開作品'}</button><button disabled={busy} aria-label={'刪除'+w.title} onClick={()=>remove(w)}><Trash2 size={14}/></button></div>}</div></article>)}</div>:<div className="empty"><Sparkles size={30}/><h3>{view==='mine'&&!mine.length?'第一個靈感，從這裡開始。':'還找不到符合的靈感。'}</h3><p>{view==='mine'&&!mine.length?'上傳圖片，留下提示詞，下次創作就有跡可循。':'試試其他關鍵字，或調整分類與模型。'}</p>{view==='mine'&&!mine.length&&<button className="primary" onClick={add}><Plus size={16}/>新增第一個作品</button>}</div>}{more&&view==='explore'&&!samples&&<div className="load-more"><button className="outline" disabled={loading} onClick={()=>loadPublic(true)}>探索更多靈感<ChevronDown size={16}/></button></div>}</>}
 </section><section className="bottom-note"><span className="brand-icon">✳</span><div><strong>好靈感，值得被好好收藏。</strong><p>圖片是結果，提示詞是起點。讓每次創作，都成為下次的靈感。</p></div><button className="text-btn" onClick={add}>開始我的收藏<ArrowUpRight size={17}/></button></section></main>
 <footer><Link className="footer-brand" href="/" onNavigate={()=>{setView('explore');setFilter('全部');}}>提示島 <span>PROMPT ISLAND</span></Link><span>Made for curious minds.</span><button onClick={()=>setInfo(true)}>關於隱私與儲存<ArrowUpRight size={13}/></button></footer>
 {notice&&<div className="toast" role="status"><Check size={16}/>{notice}</div>}
 {modal&&<div className="overlay" onClick={()=>!busy&&!processingImages&&setModal(false)}><section role="dialog" aria-modal="true" aria-labelledby="add-heading" className="modal" onClick={e=>e.stopPropagation()}><button className="close icon-btn" disabled={busy||processingImages} aria-label={editing?"關閉編輯作品":"關閉新增作品"} onClick={()=>setModal(false)}><X/></button><div className="section-eyebrow">KEEP THE SPARK</div><h2 id="add-heading">{editing?"編輯作品":"收藏新的靈感"}</h2><p className="muted">用一至兩張圖片與提示詞，記住創作的起點。</p><form onSubmit={submit}><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden
 onChange={e=>{void imageFiles(e.currentTarget.files);e.currentTarget.value='';}}/>
 {images.length>0&&<div className="upload-previews">{images.map((src,index)=>
  <div className="upload-preview" key={index}>
   <WorkImage src={src} alt={`第 ${index+1} 張圖片預覽`}/>
   <button type="button" className="icon-btn" aria-label={`移除第 ${index+1} 張圖片`}
    disabled={busy||processingImages} onClick={()=>{setImages(current=>current.filter((_,i)=>i!==index));setError('');}}><X size={16}/></button>
  </div>
 )}</div>}
 <button type="button" className="upload" disabled={busy||processingImages||images.length===2}
  onClick={()=>fileRef.current?.click()} onDragOver={e=>e.preventDefault()}
  onDrop={e=>{e.preventDefault();void imageFiles(e.dataTransfer.files);}}>
  <ImagePlus size={30}/>
  <strong>{processingImages?'正在處理圖片…':images.length===2?'已選擇兩張圖片':images.length===1?'加入第 2 張圖片':'點選或拖曳上傳圖片'}</strong>
  <span>可按 Ctrl+V 或 ⌘V 貼上圖片<br/>最多 2 張 · GIF 每張最大 3 MB，保留動畫<br/>JPG、PNG、WebP 每張最大 20 MB，優化為最長 1800px 的 JPG</span>
 </button><label>作品名稱<input value={title} required maxLength={100} placeholder="為這次創作取個名字" onChange={e=>setTitle(e.target.value)}/></label><label>提示詞<textarea required maxLength={12000} rows={5} placeholder="記下產生這個畫面的完整提示詞…" value={prompt} onChange={e=>setPrompt(e.target.value)}/></label><div className="form-row"><label>使用模型<select value={model} onChange={e=>setModel(e.target.value)}>{['ChatGPT','Midjourney','Gemini','DALL·E','Stable Diffusion','其他'].map(x=><option key={x}>{x}</option>)}</select></label><label>作品分類<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.slice(1).map(x=><option key={x}>{x}</option>)}</select></label></div>{editing?<div className="save-note">{publish?<Globe size={13}/>:<Lock size={13}/>} {publish?"儲存後會同步更新公開展。":"這筆作品目前是私密收藏。"}</div>:<><label className="public-choice"><input type="checkbox" checked={publish} onChange={e=>setPublish(e.target.checked)}/><div><strong>公開到靈感展</strong><span>公開副本供所有訪客查看與複製，Drive 原檔仍屬於你。</span></div><Globe size={19}/></label><div className="save-note"><Lock size={13}/>未勾選公開時，內容只存入你自己的 Google Drive。</div></>}{error&&<p className="form-error" role="alert">{error}</p>}<button className="primary submit" disabled={busy||processingImages} type="submit">{busy?'正在儲存…':editing?'儲存修改':publish?'存入 Drive 並公開':'私密收藏到 Drive'}<ArrowUpRight size={16}/></button></form></section></div>}
 {selected&&<div className="overlay" onClick={()=>setSelected(null)}><section role="dialog" aria-modal="true" aria-labelledby="work-heading" className="detail modal" onClick={e=>e.stopPropagation()}><button className="close icon-btn" aria-label="關閉作品詳情" onClick={()=>setSelected(null)}><X/></button><div className={selected.secondImage||selected.hasSecondImage?"detail-images detail-images-pair":"detail-images"}>
 <WorkImage className="detail-image" src={selected.image||'/api/works/'+selected.id+'/image'} alt={selected.title}/>
 {(selected.secondImage||selected.hasSecondImage)&&<WorkImage className="detail-image"
  src={selected.secondImage||'/api/works/'+selected.id+'/image?index=2'} alt={selected.title+'（第 2 張）'}/>}
 </div><div className="detail-content"><span className="model-tag">{selected.model}</span><h2 id="work-heading">{selected.title}</h2><div className="muted">{selected.category} · {selected.created_at?new Date(selected.created_at).toLocaleDateString('zh-TW'):'版面範例'}</div><h4>完整提示詞</h4><p className="full-prompt">{selected.prompt}</p><button className="primary" onClick={()=>copy(selected)}>{copied===selected.id?<Check size={16}/>:<Copy size={16}/>}複製提示詞</button>{mine.some(w=>w.id===selected.id)&&<button className="outline" disabled={busy} onClick={()=>visibility(mine.find(w=>w.id===selected.id)!)}>{publicIDs.has(selected.id)?'取消公開':'公開作品'}</button>}</div></section></div>}
 {info&&<div className="overlay" onClick={()=>setInfo(false)}><section className="modal info" role="dialog" aria-modal="true" aria-labelledby="info-heading" onClick={e=>e.stopPropagation()}><button className="close icon-btn" aria-label="關閉儲存說明" onClick={()=>setInfo(false)}><X/></button><Cloud size={32} color="#cb633c"/><h2 id="info-heading">你的創作，由你保管。</h2><p>Google 登入採用比價島相同的 Firebase 登入機制。授權後，提示島只讀寫自己的 Drive 應用程式資料，不會讀取你的其他檔案。</p><p>私人作品只存入你自己的 Google Drive。每筆收藏是獨立檔案，與比價島資料分開，不使用網站資料庫儲存私人圖片與提示詞。</p><p>選擇公開時，網站保存公開圖片與提示詞的副本，供訪客瀏覽。取消公開會移除網站副本；先前已被其他人下載的內容無法收回。</p><p>GIF 保留原始動畫，每張最大 3 MB；其他圖片會優化成最長 1800px 的 JPG。Drive 權杖只留在頁面記憶體，重新開啟或授權過期時需要再次連接。每個帳號目前最多管理 200 筆作品。</p><button className="primary" onClick={()=>setInfo(false)}>知道了<Check size={16}/></button></section></div>}
 </>;
}

