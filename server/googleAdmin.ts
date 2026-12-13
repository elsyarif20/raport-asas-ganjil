import { verifyGoogleRpc } from './googleRpc.js';
import { verifiedProxyRequest } from './proxyClient.js';
export const GOOGLE_SUPER_ADMIN_EMAILS=['lionxmumtaz@gmail.com','liyazsyarifuddin@gmail.com'] as const;
export const GOOGLE_COOKIE='__Host-raport_google_session';
export const GOOGLE_SESSION_SECONDS=8*60*60;
export interface GoogleAdminIdentity {user_id:string;email:string;name:string;role:'admin';loginMethod:'google'|'password';isSuperAdmin:true}
const hex=(value:Uint8Array)=>Array.from(value,byte=>byte.toString(16).padStart(2,'0')).join('');
const digest=async(value:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))));
export function googleSessionToken(request:Request) {
 const token=request.headers.get('cookie')?.split(';').map(item=>item.trim()).find(item=>item.startsWith(GOOGLE_COOKIE+'='))?.slice(GOOGLE_COOKIE.length+1);
 return token&&/^[a-f0-9]{64}$/.test(token)?token:null;
}
export const googleSessionCookie=(token:string,maxAge=GOOGLE_SESSION_SECONDS)=>`${GOOGLE_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
export async function googleAdminFor(request:Request,db:D1Database):Promise<GoogleAdminIdentity|null> {
 const token=googleSessionToken(request);if(!token)return null;
 const row=await db.prepare(`SELECT a.google_sub,a.email,a.name FROM raport_google_sessions s JOIN raport_google_admins a ON a.google_sub=s.google_sub WHERE s.token_hash=? AND s.expires_at>? AND a.email IN (?,?)`).bind(await digest(token),Date.now(),...GOOGLE_SUPER_ADMIN_EMAILS).first<{google_sub:string;email:string;name:string}>();
 return row?{user_id:'google:'+row.google_sub,email:row.email,name:row.name,role:'admin',loginMethod:row.google_sub.startsWith('password:')?'password':'google',isSuperAdmin:true}:null;
}
export async function googleContextFor(request:Request,db:D1Database,secret:unknown) {
 if(!await verifiedProxyRequest(request,secret))return undefined;
 return {account:await googleAdminFor(request,db),token:googleSessionToken(request)};
}
export async function revokeGoogleSession(db:D1Database,token?:string|null) {
 if(token&&/^[a-f0-9]{64}$/.test(token))await db.prepare('DELETE FROM raport_google_sessions WHERE token_hash=?').bind(await digest(token)).run();
 return googleSessionCookie('',0);
}
const passwordHex=(value:Uint8Array)=>Array.from(value,b=>b.toString(16).padStart(2,'0')).join('');
const fromHex=(value:string)=>new Uint8Array(value.match(/.{2}/g)?.map(part=>parseInt(part,16))??[]);
async function passwordDigest(password:string,salt:Uint8Array){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 return passwordHex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new Uint8Array(salt).buffer as ArrayBuffer,iterations:210000},key,256)));
}
function safeEqual(a:string,b:string){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
async function handlePasswordAdmin(body:any,db:D1Database,id:string){
 const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
 const name=typeof body.name==='string'?body.name.trim():'';
 const password=typeof body.password==='string'?body.password:'';
 if(!GOOGLE_SUPER_ADMIN_EMAILS.includes(email as typeof GOOGLE_SUPER_ADMIN_EMAILS[number]))return {status:403,body:{error:'Email ini tidak masuk daftar Super Admin yang diizinkan.'}};
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||password.length<12||password.length>128)return {status:400,body:{error:'Email tidak valid atau password harus 12–128 karakter.'}};
 if(body.intent==='register'&&(!name||name.length>100))return {status:400,body:{error:'Nama wajib diisi, maksimal 100 karakter.'}};
 const existing=await db.prepare('SELECT google_sub,password_hash FROM raport_google_admins WHERE email=?').bind(email).first<{google_sub:string;password_hash:string|null;password_salt:string|null}>();
 if(body.intent==='register'&&existing?.password_hash)return {status:409,body:{error:'Email Super Admin sudah terdaftar. Silakan masuk.'}};
 if(body.intent==='login'&&!existing?.password_hash)return {status:409,body:{error:'Email belum terdaftar. Daftarkan Super Admin terlebih dahulu.',code:'not_registered'}};
 let salt:string,hash:string,subject:string;
 if(body.intent==='register'){
  const saltBytes=crypto.getRandomValues(new Uint8Array(16));salt=passwordHex(saltBytes);hash=await passwordDigest(password,saltBytes);subject=existing?.google_sub??('password:'+email);
  await db.prepare('INSERT INTO raport_google_admins (google_sub,email,name,created_at,password_hash,password_salt) VALUES (?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,password_hash=excluded.password_hash,password_salt=excluded.password_salt').bind(subject,email,name,Date.now(),hash,salt).run();
  return {status:200,body:{ok:true,registered:true}};
 }
 salt=existing!.password_salt??'';hash=existing!.password_hash??'';
 if(!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{64}$/.test(hash)||!safeEqual(await passwordDigest(password,fromHex(salt)),hash))return {status:401,body:{error:'Email atau password salah.'}};
 const row=await db.prepare('SELECT google_sub,name FROM raport_google_admins WHERE email=?').bind(email).first<{google_sub:string;name:string}>();
 if(!row)return {status:401,body:{error:'Email atau password salah.'}};
 const token=passwordHex(crypto.getRandomValues(new Uint8Array(32)));
 const previousPin=typeof body.previousPinSession==='string'&&/^[a-f0-9]{64}$/.test(body.previousPinSession)?body.previousPinSession:null;
 const previousSession=typeof body.previousSession==='string'&&/^[a-f0-9]{64}$/.test(body.previousSession)?body.previousSession:null;
 const statements=[db.prepare('DELETE FROM raport_google_sessions WHERE expires_at<?').bind(Date.now()),db.prepare('INSERT INTO raport_google_sessions (token_hash,google_sub,expires_at) VALUES (?,?,?)').bind(await digest(token),row.google_sub,Date.now()+GOOGLE_SESSION_SECONDS*1000)];
 if(previousPin)statements.push(db.prepare('DELETE FROM raport_pin_sessions WHERE token_hash=?').bind(await digest(previousPin)));
 if(previousSession)statements.push(db.prepare('DELETE FROM raport_google_sessions WHERE token_hash=?').bind(await digest(previousSession)));
 await db.batch(statements);
 return {status:200,body:{ok:true,token,user:{name:row.name,email,role:'admin',loginMethod:'password',isSuperAdmin:true}}};
}

export async function handleGoogleAdminRpc(request:Request,db:D1Database,secret:unknown) {
 const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
 try {
  if(request.method!=='POST'||request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Permintaan tidak tersedia.'},405);
  const raw=await request.text();if(raw.length>4096)return json({error:'Permintaan terlalu besar.'},413);
  if(!await verifyGoogleRpc(request,raw,secret))return json({error:'Koneksi tidak diizinkan.'},403);
  let body:any;try{body=JSON.parse(raw);}catch{return json({error:'Data tidak valid.'},400);}
  if((body?.intent==='register'||body?.intent==='login')&&typeof body.password==='string') {
   const id=request.headers.get('x-raport-rpc-id')!;
   try { await db.batch([db.prepare('DELETE FROM raport_google_operations WHERE expires_at<?').bind(Date.now()),db.prepare('INSERT INTO raport_google_operations (id,expires_at) VALUES (?,?)').bind(id,Date.now()+180000)]); }
   catch { return json({error:'Permintaan sudah digunakan. Silakan ulangi.'},409); }
   const response=await handlePasswordAdmin(body,db,id);
   return json(response.body,response.status);
  }
  const profile=body?.profile;
  if(!['register','login'].includes(body?.intent)||!profile||typeof profile.sub!=='string'||!/^[a-zA-Z0-9_-]{1,255}$/.test(profile.sub)||typeof profile.name!=='string'||!profile.name.trim()||profile.name.length>200||profile.emailVerified!==true||typeof profile.email!=='string'||!GOOGLE_SUPER_ADMIN_EMAILS.includes(profile.email.toLowerCase() as typeof GOOGLE_SUPER_ADMIN_EMAILS[number]))return json({error:'Email Google ini belum diizinkan menjadi super admin.'},403);
  const email=profile.email.toLowerCase(),name=profile.name.trim(),id=request.headers.get('x-raport-rpc-id')!;
  const existing=await db.prepare('SELECT google_sub,email FROM raport_google_admins WHERE email=? OR google_sub=?').bind(email,profile.sub).first<{google_sub:string;email:string}>();
  if(existing&&(existing.google_sub!==profile.sub||existing.email!==email))return json({error:'Akun Google tidak sesuai dengan pemilik terdaftar.'},403);
  if(body.intent==='login'&&!existing)return json({error:'Daftar super admin terlebih dahulu.',code:'not_registered'},409);
  const commands=[db.prepare('DELETE FROM raport_google_operations WHERE expires_at<?').bind(Date.now()),db.prepare('INSERT INTO raport_google_operations (id,expires_at) VALUES (?,?)').bind(id,Date.now()+180000)];
  if(body.intent==='register')commands.push(db.prepare('INSERT INTO raport_google_admins (google_sub,email,name,created_at) VALUES (?,?,?,?) ON CONFLICT(google_sub) DO UPDATE SET name=excluded.name').bind(profile.sub,email,name,Date.now()));
  const token=body.intent==='login'?hex(crypto.getRandomValues(new Uint8Array(32))):null;
  if(token){
   commands.push(db.prepare('DELETE FROM raport_google_sessions WHERE expires_at<?').bind(Date.now()));
   commands.push(db.prepare('INSERT INTO raport_google_sessions (token_hash,google_sub,expires_at) VALUES (?,?,?)').bind(await digest(token),profile.sub,Date.now()+GOOGLE_SESSION_SECONDS*1000));
   if(typeof body.previousPinSession==='string'&&/^[a-f0-9]{64}$/.test(body.previousPinSession))commands.push(db.prepare('DELETE FROM raport_pin_sessions WHERE token_hash=?').bind(await digest(body.previousPinSession)));
   if(typeof body.previousSession==='string'&&/^[a-f0-9]{64}$/.test(body.previousSession))commands.push(db.prepare('DELETE FROM raport_google_sessions WHERE token_hash=? AND google_sub=?').bind(await digest(body.previousSession),profile.sub));
  }
  try{await db.batch(commands);}catch(error){if(String(error).includes('UNIQUE constraint'))return json({error:'Permintaan Google sudah digunakan. Mulai masuk kembali.'},409);throw error;}
  return json({ok:true,...(token?{token}:{}),user:{name,email,role:'admin',loginMethod:'google',isSuperAdmin:true}});
 }catch(error){console.error('Google admin service failed',error instanceof Error?error.name:'UnknownError');return json({error:'Layanan login Google belum tersedia.'},500);}
}
