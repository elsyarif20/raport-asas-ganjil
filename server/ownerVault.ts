import { EncryptJWT, SignJWT, importPKCS8, jwtDecrypt } from 'jose';

export const OWNER_NAMES = ['lionxmumtaz', 'liyazsyarifuddin'] as const;
export type OwnerName = typeof OWNER_NAMES[number];
export interface OwnerRecord {
  username: OwnerName; name: string; email: string;
  legacyEmail: string; legacySubject: string;
  passwordHash: string; passwordSalt: string; sessionVersion: string;
  requirePasswordChange: boolean; attemptCount: number; attemptResetAt: number;
}
export interface OwnerEntry { record: OwnerRecord; version: number }
export interface OwnerStore {
  read(username: OwnerName): Promise<OwnerEntry | null>;
  write(record: OwnerRecord, expectedVersion: number): Promise<OwnerEntry>;
}
export class OwnerError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const isOwnerName = (name: unknown): name is OwnerName =>
  typeof name === 'string' && (OWNER_NAMES as readonly string[]).includes(name);
export function ownerKey(secret: string) {
  if (!/^[a-f0-9]{64}$/.test(secret)) throw new OwnerError(503, 'Layanan akun belum siap.');
  return Uint8Array.from(secret.match(/../g)!, item => parseInt(item, 16));
}
function validRecord(record: unknown, username: OwnerName): record is OwnerRecord {
  if (!record || typeof record !== 'object') return false;
  const r = record as OwnerRecord;
  return r.username === username && typeof r.name === 'string' && r.name.length <= 100
    && typeof r.email === 'string' && r.email.length <= 254
    && /^[a-f0-9]{64}$/.test(r.passwordHash) && /^[a-f0-9]{32}$/.test(r.passwordSalt)
    && typeof r.sessionVersion === 'string' && r.sessionVersion.length >= 32
    && typeof r.legacyEmail === 'string' && typeof r.legacySubject === 'string'
    && typeof r.requirePasswordChange === 'boolean' && Number.isSafeInteger(r.attemptCount)
    && Number.isSafeInteger(r.attemptResetAt);
}
export function createRemoteOwnerStore(configuration: () => {
  url: string; privateKey: string; sessionKey: string; bootstrap: string;
}, fetcher: typeof fetch = fetch): OwnerStore {
  async function call(op: Record<string, unknown>): Promise<{document?: string; version?: number}> {
    const config = configuration();
    const key = await importPKCS8(config.privateKey, 'EdDSA');
    const token = await new SignJWT(op).setProtectedHeader({alg:'EdDSA',typ:'JWT'})
      .setIssuer('raport-vercel').setAudience('raport-owner-vault')
      .setIssuedAt().setExpirationTime('30s').setJti(crypto.randomUUID()).sign(key);
    const response = await fetcher(config.url, {method:'POST', redirect:'error',
      headers:{'Content-Type':'application/json','x-raport-vault-token':token},
      body:'{}', signal:AbortSignal.timeout(10000)});
    if (response.status === 404) return {};
    if (response.status === 409) throw new OwnerError(409, 'Akun baru saja berubah. Silakan coba lagi.');
    if (!response.ok) throw new OwnerError(503, 'Penyimpanan akun belum dapat dihubungi.');
    return response.json();
  }
  const store: OwnerStore = {
    async read(username) {
      const config = configuration();
      const result = await call({operation:'read',username});
      if (typeof result.document !== 'string') {
        let bootstrap: unknown;
        try { bootstrap = JSON.parse(config.bootstrap); } catch { throw new OwnerError(503, 'Akun pemilik belum disiapkan.'); }
        const seed = Array.isArray(bootstrap) ? bootstrap.find(item => item?.username === username) : null;
        if (!validRecord(seed, username)) return null;
        try { return await store.write(seed, 0); }
        catch (error) {
          if (error instanceof OwnerError && error.status === 409) {
            const current = await call({operation:'read',username});
            return decode(current, username);
          }
          throw error;
        }
      }
      return decode(result, username);
    },
    async write(record, expectedVersion) {
      if (!validRecord(record, record.username) || !isOwnerName(record.username)) throw new OwnerError(503, 'Data akun tidak valid.');
      const document = await new EncryptJWT({record}).setProtectedHeader({alg:'dir',enc:'A256GCM'})
        .setIssuer('raport-vercel').setAudience('raport-owner-record')
        .encrypt(ownerKey(configuration().sessionKey));
      const result = await call({operation:'write',username:record.username,document,expectedVersion});
      if (result.version !== expectedVersion + 1) throw new OwnerError(503, 'Penyimpanan akun belum dapat dipastikan.');
      return {record,version:result.version};
    },
  };
  async function decode(result: {document?: string; version?: number}, username: OwnerName): Promise<OwnerEntry | null> {
    if (!result.document) return null;
    const {payload} = await jwtDecrypt(result.document,ownerKey(configuration().sessionKey),
      {issuer:'raport-vercel',audience:'raport-owner-record',keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM']});
    if (!validRecord(payload.record,username) || !Number.isSafeInteger(result.version) || result.version! < 1)
      throw new OwnerError(503, 'Data akun tidak dapat diverifikasi.');
    return {record:payload.record,version:result.version!};
  }
  return store;
}
export const ownerStore = createRemoteOwnerStore(() => ({
  url: process.env.RAPORT_OWNER_VAULT_URL ?? '',
  privateKey: process.env.RAPORT_OWNER_PRIVATE_KEY ?? '',
  sessionKey: process.env.RAPORT_OWNER_SESSION_KEY ?? '',
  bootstrap: process.env.RAPORT_OWNER_BOOTSTRAP ?? '[]',
}));
