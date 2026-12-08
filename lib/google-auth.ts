import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
export const authError = (message='請先使用 Google 登入。',status=401) => Object.assign(new Error(message),{status});
export async function verifyGoogleToken(token:string, projectId:string, ownerEmail:string, keySet:JWTVerifyGetKey=keys) {
 if(!projectId)throw authError('登入服務尚未完成設定。',503);
 const {payload:p}=await jwtVerify(token,keySet,{issuer:'https://securetoken.google.com/'+projectId,audience:projectId,algorithms:['RS256'],clockTolerance:5});
 const now=Math.floor(Date.now()/1000),fb=p.firebase as {sign_in_provider?:string}|undefined;
 if(typeof p.sub!=='string'||!p.sub.length||p.sub.length>128||typeof p.iat!=='number'||p.iat>now+5||typeof p.exp!=='number'||p.exp<=now||typeof p.auth_time!=='number'||p.auth_time>now+5||fb?.sign_in_provider!=='google.com'||p.email_verified!==true||typeof p.email!=='string')throw authError();
 if(ownerEmail&&p.email.toLowerCase()!==ownerEmail.toLowerCase())throw authError('這個 Google 帳號無權存取此私人比價島。',403);
 return {userId:'firebase:'+p.sub,email:p.email,displayName:typeof p.name==='string'?p.name:p.email};
}
