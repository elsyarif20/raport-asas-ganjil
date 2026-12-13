import { clearOwnerCookie, ownerCookieValue, ownerJson, ownerUser, readOwnerSession } from './ownerAuth.js';
import { OwnerError, type OwnerStore } from './ownerVault.js';
export function createOwnerAwareBridge({bridge,store,secret}:{
  bridge:(request:Request)=>Promise<Response>;store:OwnerStore;secret:()=>string;
}) {
  return async(request:Request):Promise<Response> => {
    try {
      const url=new URL(request.url),action=url.searchParams.get('action');
      if(request.method==='POST'&&(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site'))
        return ownerJson({error:'Permintaan lintas situs ditolak.'},403);
      const session=ownerCookieValue(request)?await readOwnerSession(request,store,secret()):null;
      const headers=new Headers(request.headers);
      // Never trust a raw legacy owner cookie supplied by a browser.
      const pin=request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>/^raport_pin_session=[a-f0-9]{64}$/.test(s));
      headers.delete('cookie');
      if(session)headers.set('cookie','__Host-raport_google_session='+session.legacyToken);
      else if(pin)headers.set('cookie',pin);
      if(action==='session'&&request.method==='GET'&&session)return ownerJson({user:ownerUser(session.record),authenticated:true});
      if(action==='session'&&request.method==='GET'&&!session&&!pin) {
        const result=ownerJson({user:null,authenticated:false});
        if(ownerCookieValue(request))result.headers.append('Set-Cookie',clearOwnerCookie());
        return result;
      }
      if(session&&action==='logout'&&request.method==='POST') {
        const current=await store.read(session.record.username);
        if(current&&current.record.sessionVersion===session.record.sessionVersion)
          await store.write({...current.record,sessionVersion:crypto.randomUUID()},current.version);
        // Revoke the data-service token too; local revocation remains authoritative.
        await bridge(new Request(request,{headers})).catch(()=>undefined);
        const result=ownerJson({ok:true,loginMethod:'password'});
        result.headers.append('Set-Cookie',clearOwnerCookie());
        result.headers.append('Set-Cookie','raport_pin_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
        return result;
      }
      if(!session&&!pin&&!['session','pin-login','pin-preview','pin-link-session','bridge-status'].includes(action??''))
        return ownerJson({error:'Silakan masuk terlebih dahulu.'},401);
      const response=await bridge(new Request(request,{headers}));
      if(action==='pin-login'&&response.ok)response.headers.append('Set-Cookie',clearOwnerCookie());
      return response;
    } catch(error) {
      if(error instanceof OwnerError)return ownerJson({error:error.message},error.status);
      console.error('Owner session unavailable',error instanceof Error?error.name:'UnknownError');
      return ownerJson({error:'Sesi akun belum dapat diperiksa. Coba kembali.'},503);
    }
  };
}
