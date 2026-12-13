import {permissions,type AccountIdentity} from './access';
import {canManageStaffInScope,protectAdministratorScope} from './administratorScopes.js';
import {administratorUnits,validAdministratorScope} from '../src/utils/administratorScope.js';
import { INITIAL_CLASSES } from '../src/data/initialData';
import { getDefaultSubjectsForClass, MASTER_SUBJECTS_CATALOG } from '../src/data/curriculumSubjects';
import { getTeacherProfiles } from '../src/data/teacherSubjectsDatabase';
import { isSmpMukimRekapClass } from '../src/data/smpMukimRekap';
import type { MasterData, MasterRecord, SubjectMaster, TeacherMaster, SubjectClassSettings } from '../src/types/masterData';
export class MasterDataError extends Error {constructor(public status:number,message:string){super(message);}}
const classIds=new Set(INITIAL_CLASSES.filter(c=>c.id!=='all').map(c=>c.id));
const normalize=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
let defaults:MasterData|undefined;
function baseline():MasterData {
  if(defaults)return structuredClone(defaults);
  const subjects=new Map<string,SubjectMaster>();
  Object.values(MASTER_SUBJECTS_CATALOG).forEach((s,i)=>subjects.set(s.id,{kind:'subject',id:s.id,nameId:s.nameId,nameAr:s.nameAr,category:s.category,kkm:s.kkm??70,order:i+1,classIds:[],version:0}));
  for(const classId of classIds)for(const subject of getDefaultSubjectsForClass(classId)){
    if(!subjects.has(subject.id))subjects.set(subject.id,{...subject,category:subject.category as SubjectMaster['category'],kind:'subject',kkm:subject.kkm??70,classIds:[],version:0});
    subjects.get(subject.id)!.classIds.push(classId);
    if(isSmpMukimRekapClass(classId)){
      const record=subjects.get(subject.id)!;
      record.classSettings??={};
      record.classSettings[classId]={order:subject.order,nameId:subject.nameId,nameAr:subject.nameAr,category:subject.category as SubjectMaster['category']};
    }
  }
  const teachers=getTeacherProfiles().map((t,i):TeacherMaster=>({kind:'teacher',id:'teacher_'+i,name:t.name,nip:'',email:'',phone:'',unit:'Semua',version:0}));
  defaults={teachers,subjects:[...subjects.values()]};return structuredClone(defaults);
}
interface Row {kind:string;id:string;record:string;version:number;deleted:number}
export async function readMasterData(db:D1Database):Promise<MasterData> {
  const data=baseline();
  const records=new Map<string,MasterRecord>([...data.teachers,...data.subjects].map(r=>[r.kind+':'+r.id,r]));
  const rows=await db.prepare('SELECT kind,id,record,version,deleted FROM raport_master_records').all<Row>();
  for(const row of rows.results){
    const key=row.kind+':'+row.id;
    if(row.deleted)records.delete(key);
    else records.set(key,{...JSON.parse(row.record),version:row.version});
  }
  return {teachers:[...records.values()].filter((r):r is TeacherMaster=>r.kind==='teacher').sort((a,b)=>a.name.localeCompare(b.name,'id')),
    subjects:[...records.values()].filter((r):r is SubjectMaster=>r.kind==='subject').sort((a,b)=>a.order-b.order||a.nameId.localeCompare(b.nameId,'id'))};
}
const fail=(message='Data master tidak valid.'):never=>{throw new MasterDataError(400,message);};
function inputText(value:unknown,max:number,required=false):string {
  if(typeof value!=='string'||value.length>max||(required&&!value.trim()))fail();
  return (value as string).trim();
}
function validateClassSettings(raw:unknown):Record<string,SubjectClassSettings>|undefined {
  if(raw===undefined)return undefined;
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>classIds.size)fail('Pengaturan kelas mapel tidak valid.');
  return Object.fromEntries(Object.entries(raw).map(([classId,value])=>{
    if(!classIds.has(classId)||!value||typeof value!=='object'||Array.isArray(value))fail('Kelas mapel tidak valid.');
    const setting=value as Record<string,unknown>;
    if(!Number.isSafeInteger(setting.order)||(setting.order as number)<1||(setting.order as number)>9999)fail('Urutan mapel kelas tidak valid.');
    if(setting.kkm!==undefined&&(!Number.isInteger(setting.kkm)||(setting.kkm as number)<0||(setting.kkm as number)>100))fail('KKM kelas mapel tidak valid.');
    if(setting.category!==undefined&&!['pondok','umum','lisan'].includes(setting.category as string))fail('Kategori mapel kelas tidak valid.');
    return [classId,{order:setting.order as number,...(setting.kkm===undefined?{}:{kkm:setting.kkm as number}),
      ...(setting.nameId===undefined?{}:{nameId:inputText(setting.nameId,150,true)}),
      ...(setting.nameAr===undefined?{}:{nameAr:inputText(setting.nameAr,200)}),
      ...(setting.category===undefined?{}:{category:setting.category as SubjectClassSettings['category']})}];
  }));
}
function validate(raw:any,kind:'teacher'|'subject',id:string):MasterRecord {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))fail();
  if(kind==='teacher'){
    const email=inputText(raw.email??'',254);
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Email guru tidak valid.');
    if(!['SMP','SMA','TMMIA','Semua'].includes(raw.unit))fail('Pilih unit guru yang sesuai.');
    return {kind,id,name:inputText(raw.name,200,true),nip:inputText(raw.nip??'',50),email,phone:inputText(raw.phone??'',40),unit:raw.unit,version:0,...(validAdministratorScope(raw.adminScope)?{adminScope:raw.adminScope}:{})};
  }
  if(!['pondok','umum','lisan'].includes(raw.category)||!Number.isInteger(raw.kkm)||raw.kkm<0||raw.kkm>100
    ||!Number.isInteger(raw.order)||raw.order<1||raw.order>9999)fail('Kategori, KKM, atau urutan mapel tidak valid.');
  if(!Array.isArray(raw.classIds)||raw.classIds.length>classIds.size||raw.classIds.some((id:unknown)=>typeof id!=='string'||!classIds.has(id)))fail('Kelas mapel tidak valid.');
  const classSettings=validateClassSettings(raw.classSettings);
  return {kind,id,nameId:inputText(raw.nameId,150,true),nameAr:inputText(raw.nameAr??'',200),category:raw.category,kkm:raw.kkm,order:raw.order,classIds:[...new Set<string>(raw.classIds)],version:0,...(classSettings?{classSettings}:{})};
}
export async function writeMasterData(db:D1Database,input:any,operator?:AccountIdentity) {
  if(!input||!['teacher','subject'].includes(input.kind)||!['save','delete'].includes(input.operation)
    ||typeof input.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(input.id)||['__proto__','constructor','prototype'].includes(input.id)
    ||!Number.isSafeInteger(input.expectedVersion)||input.expectedVersion<0)fail();
  const kind=input.kind as 'teacher'|'subject',id=input.id as string;
  const data=await readMasterData(db),records:MasterRecord[]=kind==='teacher'?data.teachers:data.subjects;
  const existing=records.find(r=>r.id===id);
  if(input.operation==='delete'&&!existing)throw new MasterDataError(404,'Data sudah dihapus.');
  if(existing&&existing.version!==input.expectedVersion)throw new MasterDataError(409,'Data telah diperbarui pengguna lain. Muat ulang sebelum menyimpan.');
  if(!existing&&input.expectedVersion!==0)throw new MasterDataError(409,'Versi data tidak sesuai. Muat ulang data.');
  let record=input.operation==='delete'?existing!:validate(input.record,kind,id);
  let deleting=input.operation==='delete';
  if(operator&&!operator.isSuperAdmin){
    if(operator.role!=='admin'||!validAdministratorScope(operator.adminScope))throw new MasterDataError(403,'Cakupan Administrator belum ditetapkan oleh Super Admin.');
    const access=permissions(operator);
    if(record.kind==='teacher'){
      if(existing?.kind==='teacher'&&!canEditTeacher(operator,existing))throw new MasterDataError(403,'Guru lintas cakupan dikelola oleh Super Admin.');
      if(!deleting&&!administratorUnits(operator.adminScope).includes(record.unit as any)&&!(operator.adminScope==='mukim'&&record.unit==='Semua'))throw new MasterDataError(403,'Unit guru berada di luar cakupan Administrator.');
      record={...record,adminScope:operator.adminScope};
    }else{
      const previous=existing?.kind==='subject'?existing:undefined;
      const ownPrevious=previous?.classIds.filter(id=>access.canRead(id))??[];
      if(previous&&!ownPrevious.length)throw new MasterDataError(403,'Mapel berada di luar cakupan Administrator.');
      if(!deleting&&(record.classIds.some(id=>!access.canRead(id))||Object.keys(record.classSettings??{}).some(id=>!access.canRead(id))))throw new MasterDataError(403,'Kelas mapel berada di luar cakupan Administrator.');
      if(!deleting&&!record.classIds.length)fail('Pilih setidaknya satu kelas dalam cakupan Administrator.');
      const outside=previous?.classIds.filter(id=>!access.canRead(id))??[];
      const classIds=deleting?outside:[...outside,...record.classIds];
      const classSettings=Object.fromEntries(Object.entries(previous?.classSettings??{}).filter(([id])=>!access.canRead(id)));
      if(!deleting){
        const shown=scopeMasterData(data,operator).subjects.find(row=>row.id===id);
        for(const classId of record.classIds){
          const setting:SubjectClassSettings={order:record.order,nameId:record.nameId,nameAr:record.nameAr,category:record.category,kkm:record.kkm,...record.classSettings?.[classId]};
          for(const key of ['order','nameId','nameAr','category','kkm'] as const)if(!shown||record[key]!==shown[key])Object.assign(setting,{[key]:record[key]});
          classSettings[classId]=setting;
        }
      }
      if(previous)record={...previous,classIds,classSettings};else record={...record,classIds,classSettings};
      deleting=deleting&&classIds.length===0;
    }
  }
  const name=record.kind==='teacher'?record.name:record.nameId;
  if(input.operation==='save'&&records.some(r=>r.id!==id&&normalize(r.kind==='teacher'?r.name:r.nameId)===normalize(name)))
    throw new MasterDataError(409,kind==='teacher'?'Nama guru sudah ada.':'Nama mata pelajaran sudah ada.');
  if(existing?.kind==='teacher'&&(input.operation==='delete'||name!==existing.name)){
    const linked=await db.prepare('SELECT id FROM raport_pin_accounts WHERE lower(trim(name))=lower(trim(?)) LIMIT 1').bind(existing.name).first();
    if(linked)throw new MasterDataError(409,'Guru masih memiliki akun aktif. Nonaktifkan akun tersebut di Akses akun sebelum mengganti nama atau menghapus guru.');
  }
  const guard=crypto.randomUUID(),version=input.expectedVersion;
  const guardSql=version===0
    ? 'INSERT INTO raport_write_guards (id,valid) VALUES (?,CASE WHEN NOT EXISTS(SELECT 1 FROM raport_master_records WHERE kind=? AND id=?) THEN 1 ELSE 0 END)'
    : 'INSERT INTO raport_write_guards (id,valid) VALUES (?,CASE WHEN EXISTS(SELECT 1 FROM raport_master_records WHERE kind=? AND id=? AND version=?) THEN 1 ELSE 0 END)';
  try{
    await db.batch(protectAdministratorScope(db,operator,[
      db.prepare(guardSql).bind(guard,kind,id,...(version===0?[]:[version])),
      db.prepare('INSERT INTO raport_master_records (kind,id,record,name_key,version,deleted,updated_at) VALUES (?,?,?,?,1,?,?) ON CONFLICT(kind,id) DO UPDATE SET record=excluded.record,name_key=excluded.name_key,version=raport_master_records.version+1,deleted=excluded.deleted,updated_at=excluded.updated_at')
        .bind(kind,id,JSON.stringify({...record,version:undefined}),normalize(name),deleting?1:0,Date.now()),
      db.prepare('DELETE FROM raport_write_guards WHERE id=?').bind(guard),
    ]));
  }catch(error){if(String(error).includes('raport_write_conflict'))throw new MasterDataError(409,'Data telah berubah. Muat ulang lalu coba lagi.');if(String(error).includes('UNIQUE constraint'))throw new MasterDataError(409,'Nama data sudah digunakan.');throw error;}
  return {ok:true,data:await readMasterData(db)};
}

function canEditTeacher(operator:AccountIdentity,teacher:TeacherMaster){
  return teacher.adminScope?teacher.adminScope===operator.adminScope:canManageStaffInScope(operator,{name:teacher.name,role:'wali_kelas'});
}
export function scopeMasterData(data:MasterData,operator:AccountIdentity):MasterData {
  const access=permissions(operator);
  if(operator.role==='admin'&&operator.isSuperAdmin===true)return data;
  if(operator.role!=='admin')return {teachers:[],subjects:data.subjects.filter(row=>row.classIds.some(id=>access.canRead(id))).map(row=>({...row,classIds:row.classIds.filter(id=>access.canRead(id)),classSettings:Object.fromEntries(Object.entries(row.classSettings??{}).filter(([id])=>access.canRead(id)))}))};
  return {
    teachers:data.teachers.filter(row=>row.adminScope===operator.adminScope&&validAdministratorScope(operator.adminScope)||permissions({name:row.name,role:'wali_kelas'}).user.assignedClassIds?.some(id=>access.canRead(id))).map(row=>({...row,readOnly:!canEditTeacher(operator,row)})),
    subjects:data.subjects.filter(row=>row.classIds.some(id=>access.canRead(id))).map(row=>{
      const classIds=row.classIds.filter(id=>access.canRead(id));
      const first=row.classSettings?.[classIds[0]];
      return {...row,...first,classIds,classSettings:Object.fromEntries(Object.entries(row.classSettings??{}).filter(([id])=>access.canRead(id)))};
    }),
  };
}
