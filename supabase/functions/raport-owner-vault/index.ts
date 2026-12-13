import { importSPKI, jwtVerify } from 'npm:jose@6.2.18';

// Public verification key only. The signing private key exists exclusively in Vercel.
const PUBLIC_KEY = "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA6KdYGq4jSQCS74w7sl90s5V1CJEDKxn0jIuOReVsSwg=\n-----END PUBLIC KEY-----\n";
const USERS = new Set(['lionxmumtaz','liyazsyarifuddin']);
const privateHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:privateHeaders});
Deno.serve(async(request:Request)=>{
  try {
    if(request.method!=='POST')return json({error:'Method not allowed'},405);
    const token=request.headers.get('x-raport-vault-token')??'';
    if(!token||token.length>24000)return json({error:'Unauthorized'},401);
    let payload;
    try {
      ({payload}=await jwtVerify(token,await importSPKI(PUBLIC_KEY,'EdDSA'),{
        algorithms:['EdDSA'],issuer:'raport-vercel',audience:'raport-owner-vault',maxTokenAge:'30s',
      }));
    } catch {return json({error:'Unauthorized'},401);}
    const {username,operation,document,expectedVersion}=payload;
    if(typeof username!=='string'||!USERS.has(username))return json({error:'Invalid account'},400);
    const base=Deno.env.get('SUPABASE_URL'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!base||!service)return json({error:'Service unavailable'},503);
    const headers={'apikey':service,'Authorization':'Bearer '+service,'Content-Type':'application/json','Prefer':'return=representation'};
    const endpoint=base+'/rest/v1/raport_owner_vault';
    if(operation==='read') {
      const response=await fetch(endpoint+'?username=eq.'+encodeURIComponent(username)+'&select=document,version',{headers});
      if(!response.ok)return json({error:'Storage unavailable'},503);
      const rows=await response.json();
      return rows.length?json(rows[0]):json({error:'Not found'},404);
    }
    if(operation!=='write'||typeof document!=='string'||document.length>18000||!Number.isSafeInteger(expectedVersion)||(expectedVersion as number)<0)
      return json({error:'Invalid operation'},400);
    const version=(expectedVersion as number)+1;
    const response=await fetch(endpoint+(expectedVersion===0?'':'?username=eq.'+encodeURIComponent(username)+'&version=eq.'+String(expectedVersion)),{
      method:expectedVersion===0?'POST':'PATCH',headers,
      body:JSON.stringify({...(expectedVersion===0?{username}:{}),document,version}),
    });
    if(response.status===409)return json({error:'Version conflict'},409);
    if(!response.ok)return json({error:'Storage unavailable'},503);
    const rows=await response.json();
    if(rows.length!==1)return json({error:'Version conflict'},409);
    return json({version});
  } catch {return json({error:'Service unavailable'},503);}
});
