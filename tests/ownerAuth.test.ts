import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authenticateOwner, createOwnerAuthHandler, hashOwnerPassword, OWNER_COOKIE, ownerSessionCookie, readOwnerSession } from '../server/ownerAuth';
import { createOwnerAwareBridge } from '../server/ownerBridge';
import { OwnerError, type OwnerEntry, type OwnerName, type OwnerRecord, type OwnerStore } from '../server/ownerVault';
const json=(response:Response):Promise<any>=>response.json();
const origin='https://raport.test', secret='93'.repeat(32), password='CorrectOwnerPassword123!';
class MemoryStore implements OwnerStore {
  value:OwnerEntry|null=null;
  async read(username:OwnerName){return this.value?.record.username===username?structuredClone(this.value):null;}
  async write(record:OwnerRecord,version:number){
    if((this.value?.version??0)!==version)throw new OwnerError(409,'Conflict');
    this.value={record:structuredClone(record),version:version+1};return structuredClone(this.value);
  }
}
function request(action:string,body?:unknown,cookie?:string,headers:Record<string,string>={}) {
  return new Request(origin+'/api/owner?action='+action,{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{origin,'Content-Type':'application/json'}),...(cookie?{cookie}:{}),...headers},
    ...(body===undefined?{}:{body:JSON.stringify(body)})});
}
function cookie(response:Response){return response.headers.getSetCookie().find(s=>s.startsWith(OWNER_COOKIE+'='))!.split(';')[0];}
async function fixture() {
  const store=new MemoryStore();
  await store.write({username:'lionxmumtaz',name:'Abu Mumtaz',email:'',legacyEmail:'lionxmumtaz@gmail.com',legacySubject:'vercel_owner_lionxmumtaz',
    passwordSalt:'ab'.repeat(16),passwordHash:await hashOwnerPassword(password,'ab'.repeat(16)),sessionVersion:crypto.randomUUID(),
    requirePasswordChange:true,attemptCount:0,attemptResetAt:0},0);
  let dataLogins=0;
  const handler=createOwnerAuthHandler({store,secret:()=>secret,dataSession:async()=>{dataLogins++;return '71'.repeat(32);}});
  return {store,handler,dataLogins:()=>dataLogins};
}
test('owner signs in using only username/password and a verified session opens all admin workspaces',async()=>{
  const f=await fixture(),response=await f.handler(request('login',{name:' LIONXMUMTAZ ',password}));
  assert.equal(response.status,200);assert.equal(f.dataLogins(),1);
  const user=(await json(response)).user;assert.equal(user.isSuperAdmin,true);assert.equal(user.email,'');assert.equal(user.username,'lionxmumtaz');
  assert.deepEqual(user.availableUnits,['SMP','SMA','TMMIA']);
  assert.match(response.headers.get('set-cookie')!,/HttpOnly; Secure; SameSite=Lax/);
  assert.ok(!JSON.stringify(user).includes('passwordHash'));
  const session=await readOwnerSession(request('profile',undefined,cookie(response)),f.store,secret);
  assert.equal(session?.record.username,'lionxmumtaz');assert.equal(session?.legacyToken,'71'.repeat(32));
  let passedCookie='';
  const bridge=createOwnerAwareBridge({store:f.store,secret:()=>secret,bridge:async req=>{passedCookie=req.headers.get('cookie')??'';return Response.json({students:[]});}});
  const students=await bridge(new Request(origin+'/api/raport?action=students',{headers:{cookie:cookie(response)}}));
  assert.equal(students.status,200);assert.equal(passedCookie,'__Host-raport_google_session='+'71'.repeat(32));
});
test('wrong password never creates a data-service session; persistent attempt limit survives new handlers',async()=>{
  const f=await fixture();
  for(let i=0;i<10;i++){const r=await f.handler(request('login',{name:'lionxmumtaz',password:'wrong'}));assert.equal(r.status,401);assert.equal(r.headers.get('set-cookie'),null);}
  const r=await f.handler(request('login',{name:'lionxmumtaz',password}));assert.equal(r.status,429);assert.equal(f.dataLogins(),0);
  const entry=(await f.store.read('lionxmumtaz'))!;
  await f.store.write({...entry.record,attemptResetAt:Date.now()-1},entry.version);
  assert.equal((await f.handler(request('login',{name:'lionxmumtaz',password}))).status,200);
});
test('unknown names, prototype names, invalid JSON and public registration cannot provision owners',async()=>{
  const f=await fixture();
  for(const name of ['untrusted','__proto__','constructor'])assert.equal((await f.handler(request('login',{name,password}))).status,401);
  assert.equal((await f.handler(request('register',{name:'lionxmumtaz',password}))).status,404);
  assert.equal((await f.handler(request('login',[]))).status,400);assert.equal(f.dataLogins(),0);
});
test('credentials cannot be submitted from a foreign origin or without JSON',async()=>{
  const f=await fixture();
  assert.equal((await f.handler(request('login',{name:'lionxmumtaz',password},undefined,{origin:'https://evil.test'}))).status,403);
  assert.equal((await f.handler(request('login',{name:'lionxmumtaz',password},undefined,{'sec-fetch-site':'cross-site'}))).status,403);
  assert.equal((await f.handler(request('login',{name:'lionxmumtaz',password},undefined,{'Content-Type':'text/plain'}))).status,415);
});
test('changing password and optional contact email persists, invalidates the old session, and rejects the old password',async()=>{
  const f=await fixture(),login=await f.handler(request('login',{name:'lionxmumtaz',password})),oldCookie=cookie(login);
  const nextPassword='MyNewPrivatePassword456!';
  const update=await f.handler(request('profile',{name:'Pemilik sekolah',email:'owner@example.org',currentPassword:password,newPassword:nextPassword,confirmPassword:nextPassword,role:'guru',legacyEmail:'attacker@example.org'},oldCookie));
  assert.equal(update.status,200);
  const result=await json(update);assert.equal(result.profile.email,'owner@example.org');assert.equal(result.profile.requirePasswordChange,false);assert.equal(result.profile.role,'admin');
  assert.equal(await readOwnerSession(request('profile',undefined,oldCookie),f.store,secret),null);
  const active=await readOwnerSession(request('profile',undefined,cookie(update)),f.store,secret);
  assert.equal(active?.record.name,'Pemilik sekolah');assert.equal(active?.record.legacyEmail,'lionxmumtaz@gmail.com');
  assert.equal((await f.handler(request('login',{name:'lionxmumtaz',password}))).status,401);
  assert.equal((await f.handler(request('login',{name:'lionxmumtaz',password:nextPassword}))).status,200);
});
test('password rotation works while contact email is empty and requires the current password',async()=>{
  const f=await fixture(),login=await f.handler(request('login',{name:'lionxmumtaz',password})),c=cookie(login);
  assert.equal((await f.handler(request('profile',{email:''},c))).status,400);
  assert.equal((await f.handler(request('profile',{currentPassword:'incorrect',newPassword:'AnotherPassword567!',confirmPassword:'AnotherPassword567!'},c))).status,401);
  const update=await f.handler(request('profile',{currentPassword:password,email:'',newPassword:'AnotherPassword567!',confirmPassword:'AnotherPassword567!'},c));
  assert.equal(update.status,200);assert.equal((await json(update)).profile.email,'');
});
test('forged, expired and different-domain owner cookies do not authenticate',async()=>{
  const f=await fixture(),login=await f.handler(request('login',{name:'lionxmumtaz',password})),c=cookie(login);
  assert.equal(await readOwnerSession(request('profile',undefined,c.slice(0,-3)+'xxx'),f.store,secret),null);
  assert.equal(await readOwnerSession(new Request('https://other.test/api/owner?action=profile',{headers:{cookie:c}}),f.store,secret),null);
  const expired=await ownerSessionCookie(f.store.value!.record,'71'.repeat(32),origin,secret,Math.floor(Date.now()/1000)-5);
  assert.equal(await readOwnerSession(request('profile',undefined,expired.split(';')[0]),f.store,secret),null);
});
test('raw legacy cookies cannot bypass the local owner login; staff PIN links remain usable',async()=>{
  const f=await fixture();let forwarded='';
  const bridge=createOwnerAwareBridge({store:f.store,secret:()=>secret,bridge:async req=>{forwarded=req.headers.get('cookie')??'';return Response.json({user:{role:'guru',loginMethod:'pin'}});}});
  const legacy='__Host-raport_google_session='+'71'.repeat(32);
  const noAccess=await bridge(new Request(origin+'/api/raport?action=students',{headers:{cookie:legacy}}));
  assert.equal(noAccess.status,401);assert.equal(forwarded,'');
  const anon=await bridge(new Request(origin+'/api/raport?action=session',{headers:{cookie:legacy}}));assert.equal((await json(anon)).user,null);
  const pin='raport_pin_session='+'45'.repeat(32);
  const teacher=await bridge(new Request(origin+'/api/raport?action=session',{headers:{cookie:pin+'; '+legacy}}));
  assert.equal(teacher.status,200);assert.equal(forwarded,pin);assert.equal((await json(teacher)).user.role,'guru');
});
test('logout revokes the owner session even when the data service is unavailable',async()=>{
  const f=await fixture(),login=await f.handler(request('login',{name:'lionxmumtaz',password})),c=cookie(login);
  const bridge=createOwnerAwareBridge({store:f.store,secret:()=>secret,bridge:async()=>{throw new Error('Offline');}});
  const out=await bridge(new Request(origin+'/api/raport?action=logout',{method:'POST',headers:{origin,'Content-Type':'application/json',cookie:c},body:'{}'}));
  assert.equal(out.status,200);assert.equal((await json(out)).loginMethod,'password');
  assert.match(out.headers.get('set-cookie')!,/Max-Age=0/);assert.equal(await readOwnerSession(request('profile',undefined,c),f.store,secret),null);
});
test('a failed data-service handshake cannot issue an owner browser session',async()=>{
  const f=await fixture();
  const handler=createOwnerAuthHandler({store:f.store,secret:()=>secret,dataSession:async()=>{throw new OwnerError(503,'Data service unavailable');}});
  const response=await handler(request('login',{name:'lionxmumtaz',password}));
  assert.equal(response.status,503);assert.equal(response.headers.get('set-cookie'),null);
});
test('concurrent credential changes cannot reuse a stale compare-and-swap version',async()=>{
  const f=await fixture(),a=(await f.store.read('lionxmumtaz'))!,b=(await f.store.read('lionxmumtaz'))!;
  await f.store.write({...a.record,sessionVersion:crypto.randomUUID()},a.version);
  await assert.rejects(f.store.write({...b.record,email:'stale@example.org'},b.version),error=>error instanceof OwnerError&&error.status===409);
  assert.equal(f.store.value?.record.email,'');
});
