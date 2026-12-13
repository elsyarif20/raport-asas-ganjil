import { createOwnerAuthHandler, issueLegacyDataSession } from '../server/ownerAuth.js';
import { ownerStore } from '../server/ownerVault.js';
const handler=createOwnerAuthHandler({
  store:ownerStore,
  secret:()=>process.env.RAPORT_OWNER_SESSION_KEY??'',
  dataSession:record=>issueLegacyDataSession(record,process.env.RAPORT_PROXY_KEY??''),
  configured:()=>Boolean(process.env.RAPORT_OWNER_VAULT_URL&&process.env.RAPORT_OWNER_PRIVATE_KEY&&process.env.RAPORT_OWNER_SESSION_KEY&&process.env.RAPORT_PROXY_KEY),
});
export const GET=handler;
export const POST=handler;
