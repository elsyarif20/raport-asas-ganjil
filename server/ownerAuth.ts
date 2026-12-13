import { EncryptJWT, jwtDecrypt } from 'jose';
import { isOwnerName, ownerKey, OwnerError, type OwnerEntry, type OwnerName, type OwnerRecord, type OwnerStore } from './ownerVault.js';
import { permissions } from './access.js';
import { signGoogleRpc } from './googleRpc.js';
import { validProxyKey } from './proxyClient.js';
export const OWNER_COOKIE = '__Host-raport_owner_session';
const SESSION_SECONDS = 8 * 60 * 60;
const WINDOW_MS = 15 * 60 * 1000;
export const ownerHeaders = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
export const ownerJson = (body: unknown, status = 200) => Response.json(body,{status,headers:ownerHeaders});
export const clearOwnerCookie = () => OWNER_COOKIE+'=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
export function ownerCookieValue(request: Request) {
  return request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(OWNER_COOKIE+'='))?.slice(OWNER_COOKIE.length+1) ?? null;
}
const hex = (value: Uint8Array) => Array.from(value,b=>b.toString(16).padStart(2,'0')).join('');
export async function hashOwnerPassword(password: string, salt: string) {
  const material = await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bytes = Uint8Array.from(salt.match(/../g) ?? [],item=>parseInt(item,16));
  return hex(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes,iterations:210000},material,256)));
}
function equal(left: string, right: string) {
  let diff=left.length ^ right.length;
  for(let i=0;i<Math.max(left.length,right.length);i++) diff|=(left.charCodeAt(i)||0)^(right.charCodeAt(i)||0);
  return diff===0;
}
export const ownerUser = (record: OwnerRecord) => ({
  ...permissions({name:record.name,role:'admin',isSuperAdmin:true}).user,
  username:record.username,email:record.email,loginMethod:'password' as const,isSuperAdmin:true,
  requirePasswordChange:record.requirePasswordChange,
});
export interface OwnerSession extends OwnerEntry { legacyToken: string; expiresAt: number }
export async function readOwnerSession(request: Request, store: OwnerStore, secret: string): Promise<OwnerSession | null> {
  const cookie=ownerCookieValue(request);
  if(!cookie || cookie.length>6000) return null;
  let payload;
  try {
    ({payload}=await jwtDecrypt(cookie,ownerKey(secret),{
      issuer:'raport-vercel',audience:'raport-owner-session:'+new URL(request.url).origin,
      keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],
    }));
  } catch { return null; }
  if(!isOwnerName(payload.username)||typeof payload.sessionVersion!=='string'
    ||typeof payload.legacyToken!=='string'||!/^[a-f0-9]{64}$/.test(payload.legacyToken)
    ||typeof payload.exp!=='number') return null;
  const entry=await store.read(payload.username);
  if(!entry||entry.record.sessionVersion!==payload.sessionVersion) return null;
  return {...entry,legacyToken:payload.legacyToken,expiresAt:payload.exp};
}
export async function ownerSessionCookie(record: OwnerRecord, legacyToken: string, origin: string, secret: string, expiresAt?: number) {
  const expiration=expiresAt ?? Math.floor(Date.now()/1000)+SESSION_SECONDS;
  const token=await new EncryptJWT({username:record.username,sessionVersion:record.sessionVersion,legacyToken})
    .setProtectedHeader({alg:'dir',enc:'A256GCM'}).setIssuer('raport-vercel')
    .setAudience('raport-owner-session:'+origin).setIssuedAt().setExpirationTime(expiration)
    .setJti(crypto.randomUUID()).encrypt(ownerKey(secret));
  return OWNER_COOKIE+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+Math.max(0,expiration-Math.floor(Date.now()/1000));
}
export async function authenticateOwner(store: OwnerStore, username: OwnerName, password: string): Promise<OwnerEntry> {
  let reserved: OwnerEntry | null=null;
  for(let i=0;i<3;i++) {
    const current=await store.read(username);
    if(!current) throw new OwnerError(401,'Nama akun atau password salah.');
    const now=Date.now(), active=current.record.attemptResetAt>now;
    if(active&&current.record.attemptCount>=10) throw new OwnerError(429,'Terlalu banyak percobaan. Coba lagi setelah 15 menit.');
    const record={...current.record,attemptCount:active?current.record.attemptCount+1:1,attemptResetAt:active?current.record.attemptResetAt:now+WINDOW_MS};
    try {reserved=await store.write(record,current.version);break;}
    catch(error){if(!(error instanceof OwnerError&&error.status===409))throw error;}
  }
  if(!reserved)throw new OwnerError(409,'Akun sedang diproses. Silakan coba lagi.');
  if(!equal(await hashOwnerPassword(password,reserved.record.passwordSalt),reserved.record.passwordHash))
    throw new OwnerError(401,'Nama akun atau password salah.');
  for(let i=0;i<3;i++) {
    const current=await store.read(username);
    if(!current||current.record.sessionVersion!==reserved.record.sessionVersion)
      throw new OwnerError(401,'Akun telah berubah. Gunakan password terbaru.');
    try {return await store.write({...current.record,attemptCount:0,attemptResetAt:0},current.version);}
    catch(error){if(!(error instanceof OwnerError&&error.status===409))throw error;}
  }
  throw new OwnerError(409,'Akun sedang diproses. Silakan coba lagi.');
}
// The existing data service accepts signed server identity assertions. The email
// fields below are compatibility identifiers; optional contact email is never used
// to authenticate an owner and Google OAuth is never invoked.
export async function issueLegacyDataSession(record: OwnerRecord, proxyKey: string, fetcher: typeof fetch=fetch) {
  if(!validProxyKey(proxyKey))throw new OwnerError(503,'Koneksi data rapor belum siap.');
  const backend='https://raport-pondok.abumumtaz.chatgpt.site/api/google-admin';
  async function call(intent:'register'|'login') {
    const body=JSON.stringify({intent,profile:{sub:record.legacySubject,email:record.legacyEmail,name:record.name,emailVerified:true}});
    const time=String(Date.now()),id=crypto.randomUUID();
    const signature=await signGoogleRpc('POST',backend,time,id,body,proxyKey);
    const response=await fetcher(backend,{method:'POST',body,redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','x-raport-rpc-time':time,'x-raport-rpc-id':id,'x-raport-rpc-signature':signature}});
    const data=await response.json() as {ok?:boolean;token?:string;code?:string;user?:{role?:string}};
    return {response,data};
  }
  let result=await call('login');
  if(result.data.code==='not_registered') {
    const registration=await call('register');
    if(!registration.response.ok||!registration.data.ok)throw new OwnerError(503,'Akun belum dapat dihubungkan ke data rapor.');
    result=await call('login');
  }
  if(!result.response.ok||!result.data.ok||typeof result.data.token!=='string'||!/^[a-f0-9]{64}$/.test(result.data.token))
    throw new OwnerError(503,'Akun belum dapat dihubungkan ke data rapor.');
  return result.data.token;
}
export interface OwnerAuthDependencies {
  store: OwnerStore; secret:()=>string;
  dataSession:(record:OwnerRecord)=>Promise<string>; configured?:()=>boolean;
}
export function createOwnerAuthHandler({store,secret,dataSession,configured=()=>true}: OwnerAuthDependencies) {
  return async(request:Request):Promise<Response> => {
    try {
      const url=new URL(request.url),action=url.searchParams.get('action');
      if(request.method==='GET'&&action==='status')
        return ownerJson({configured:configured(),method:'username-password',registration:false});
      if(!['GET','POST'].includes(request.method))return ownerJson({error:'Metode tidak tersedia.'},405);
      if(request.method==='POST') {
        if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')
          return ownerJson({error:'Permintaan lintas situs ditolak.'},403);
        if(request.headers.get('content-type')?.split(';')[0]!=='application/json')
          return ownerJson({error:'Format data tidak valid.'},415);
      }
      if(action!=='login'&&action!=='profile')return ownerJson({error:'Operasi tidak tersedia. Akun pemilik sudah disiapkan.'},404);
      if(action==='login'&&request.method!=='POST')return ownerJson({error:'Metode tidak tersedia.'},405);
      let input:Record<string,unknown>={};
      if(request.method==='POST') {
        if(Number(request.headers.get('content-length'))>4096)throw new OwnerError(413,'Permintaan terlalu besar.');
        const raw=await request.text();
        if(raw.length>4096)throw new OwnerError(413,'Permintaan terlalu besar.');
        try { const value:unknown=JSON.parse(raw);if(!value||typeof value!=='object'||Array.isArray(value))throw new Error();input=value as Record<string,unknown>; }
        catch { throw new OwnerError(400,'Data akun tidak valid.'); }
      }
      if(action==='login') {
        const username=typeof input.name==='string'?input.name.trim().toLowerCase():'';
        if(!isOwnerName(username)||typeof input.password!=='string'||input.password.length<1||input.password.length>128)
          throw new OwnerError(401,'Nama akun atau password salah.');
        const entry=await authenticateOwner(store,username,input.password);
        const legacyToken=await dataSession(entry.record);
        // A concurrent password change must prevent issuance of a fresh session.
        const latest=await store.read(username);
        if(!latest||latest.record.sessionVersion!==entry.record.sessionVersion)throw new OwnerError(401,'Akun telah berubah. Silakan masuk kembali.');
        const response=ownerJson({ok:true,user:ownerUser(latest.record)});
        response.headers.append('Set-Cookie',await ownerSessionCookie(latest.record,legacyToken,url.origin,secret()));
        response.headers.append('Set-Cookie','raport_pin_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
        response.headers.append('Set-Cookie','__Host-raport_google_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
        return response;
      }
      const session=await readOwnerSession(request,store,secret());
      if(!session)throw new OwnerError(401,'Silakan masuk sebagai Super Admin.');
      if(request.method==='GET')return ownerJson({profile:ownerUser(session.record)});
      if(typeof input.currentPassword!=='string'||input.currentPassword.length>128)
        throw new OwnerError(400,'Masukkan password saat ini.');
      const current=await authenticateOwner(store,session.record.username,input.currentPassword);
      if(current.record.sessionVersion!==session.record.sessionVersion)throw new OwnerError(401,'Sesi akun telah berakhir.');
      const name=typeof input.name==='string'?input.name.trim():current.record.name;
      const email=typeof input.email==='string'?input.email.trim():current.record.email;
      if(!name||name.length>100||email.length>254||(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))
        throw new OwnerError(400,'Nama atau email kontak tidak valid.');
      let passwordHash=current.record.passwordHash,passwordSalt=current.record.passwordSalt;
      const change=typeof input.newPassword==='string'&&input.newPassword.length>0;
      if(change) {
        if((input.newPassword as string).length<12||(input.newPassword as string).length>128||input.newPassword!==input.confirmPassword)
          throw new OwnerError(400,'Password baru harus 12–128 karakter dan konfirmasinya harus sama.');
        passwordSalt=hex(crypto.getRandomValues(new Uint8Array(16)));
        passwordHash=await hashOwnerPassword(input.newPassword as string,passwordSalt);
      }
      if(current.record.requirePasswordChange&&!change)throw new OwnerError(400,'Ganti password awal untuk menyelesaikan pengaturan akun.');
      const record={...current.record,name,email,passwordHash,passwordSalt,
        sessionVersion:crypto.randomUUID(),requirePasswordChange:change?false:current.record.requirePasswordChange};
      const saved=await store.write(record,current.version);
      const response=ownerJson({ok:true,profile:ownerUser(saved.record)});
      response.headers.append('Set-Cookie',await ownerSessionCookie(saved.record,session.legacyToken,url.origin,secret(),session.expiresAt));
      return response;
    } catch(error) {
      if(error instanceof OwnerError)return ownerJson({error:error.message},error.status);
      console.error('Owner authentication unavailable',error instanceof Error?error.name:'UnknownError');
      return ownerJson({error:'Layanan akun belum dapat dihubungi. Silakan coba kembali.'},503);
    }
  };
}
