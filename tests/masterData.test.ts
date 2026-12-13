import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {readMasterData,writeMasterData,MasterDataError} from '../server/masterData';
import {handleApi,saveStudents,type Environment} from '../server/api';
import {masterSubjectsForClasses} from '../src/services/masterDataApi';
import {INITIAL_CLASSES} from '../src/data/initialData';
import {configureClassSubjects,getSubjectsForClass,getDefaultSubjectsForClass} from '../src/data/curriculumSubjects';
class Database {
  sql=new DatabaseSync(':memory:');
  constructor(){const dir=new URL('../drizzle/',import.meta.url);for(const file of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort())this.sql.exec(readFileSync(new URL(file,dir),'utf8'));}
  prepare(sql:string){const db=this;const statement=(params:any[]=[]):any=>({bind:(...values:any[])=>statement(values),sql,params,first:async()=>db.sql.prepare(sql).get(...params)??null,all:async()=>({results:db.sql.prepare(sql).all(...params)}),run:async()=>({meta:{changes:Number(db.sql.prepare(sql).run(...params).changes)}})});return statement();}
  async batch(commands:any[]){this.sql.exec('BEGIN');try{const rows=commands.map(c=>/^SELECT/i.test(c.sql)?{results:this.sql.prepare(c.sql).all(...c.params),meta:{changes:0}}:{results:[],meta:{changes:Number(this.sql.prepare(c.sql).run(...c.params).changes)}});this.sql.exec('COMMIT');return rows;}catch(e){this.sql.exec('ROLLBACK');throw e;}}
  env(){return {DB:this as unknown as D1Database,ASSETS:{} as Fetcher} satisfies Environment;}
}
const teacher=(id='custom_teacher')=>({kind:'teacher',id,name:'Guru Uji Persisten',nip:'G-101',phone:'08123456789',email:'guru@example.org',unit:'SMA'});
const subject=(id='custom_subject')=>({kind:'subject',id,nameId:'Literasi Digital Uji',nameAr:'الثقافة الرقمية',category:'umum',kkm:75,order:50,classIds:['1a']});
const json=(r:Response):Promise<any>=>r.json();
function request(body?:unknown,role:'owner'|'guru'|'anonymous'='owner'){
  return new Request('https://raport.test/api/raport?action=master-data',{method:body===undefined?'GET':'POST',
    headers:{...(body===undefined?{}:{origin:'https://raport.test','Content-Type':'application/json'}),
      ...(role==='anonymous'?{}:{'oai-authenticated-user-id':role,'oai-authenticated-user-email':role==='owner'?'lionxmumtaz@gmail.com':'teacher@example.org'})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})});
}
test('teacher CRUD persists across reads, keeps a stable ID, and rejects stale writes',async()=>{
  const db=new Database(),d=db.env().DB;
  await writeMasterData(d,{kind:'teacher',id:'custom_teacher',expectedVersion:0,operation:'save',record:teacher()});
  const created=(await readMasterData(d)).teachers.find(t=>t.id==='custom_teacher')!;assert.equal(created.phone,'08123456789');assert.equal(created.version,1);
  await writeMasterData(d,{kind:'teacher',id:created.id,expectedVersion:1,operation:'save',record:{...created,name:'Guru Setelah Diubah',phone:'08999'}});
  await assert.rejects(writeMasterData(d,{kind:'teacher',id:created.id,expectedVersion:1,operation:'save',record:created}),e=>e instanceof MasterDataError&&e.status===409);
  const updated=(await readMasterData(d)).teachers.find(t=>t.id===created.id)!;assert.equal(updated.name,'Guru Setelah Diubah');assert.equal(updated.phone,'08999');
  await writeMasterData(d,{kind:'teacher',id:updated.id,expectedVersion:updated.version,operation:'delete'});
  assert.equal((await readMasterData(d)).teachers.some(t=>t.id===updated.id),false);
});
test('deleted default teachers do not reappear after the directory is reloaded',async()=>{
  const db=new Database(),d=db.env().DB,defaultTeacher=(await readMasterData(d)).teachers[0];
  await writeMasterData(d,{kind:'teacher',id:defaultTeacher.id,operation:'delete',expectedVersion:0});
  assert.equal((await readMasterData(d)).teachers.some(t=>t.id===defaultTeacher.id),false);
  assert.equal((await readMasterData(d)).teachers.some(t=>t.id===defaultTeacher.id),false);
});
test('subject changes reach the selected class while preserving stored grades when removed',async()=>{
  const db=new Database(),d=db.env().DB;
  await saveStudents(d,{name:'Owner',role:'admin',isSuperAdmin:true},[{kind:'upsert',student:{id:'student_test',classId:'1a',name:'Santri Uji',nisn:'1234567890',scores:{custom_subject:86},keterangan:''}}]);
  const before=db.sql.prepare('SELECT record FROM raport_students WHERE id=?').get('student_test')!;
  await writeMasterData(d,{kind:'subject',id:'custom_subject',expectedVersion:0,operation:'save',record:subject()});
  let data=await readMasterData(d),record=data.subjects.find(s=>s.id==='custom_subject')!;
  assert.ok(masterSubjectsForClasses(data,INITIAL_CLASSES)['1a'].some(s=>s.id===record.id&&s.kkm===75));
  await writeMasterData(d,{kind:'subject',id:record.id,expectedVersion:record.version,operation:'save',record:{...record,nameId:'Literasi Digital Terbaru',kkm:80}});
  data=await readMasterData(d);record=data.subjects.find(s=>s.id===record.id)!;
  assert.equal(masterSubjectsForClasses(data,INITIAL_CLASSES)['1a'].find(s=>s.id===record.id)?.nameId,'Literasi Digital Terbaru');
  await writeMasterData(d,{kind:'subject',id:record.id,expectedVersion:record.version,operation:'delete'});
  assert.equal(masterSubjectsForClasses(await readMasterData(d),INITIAL_CLASSES)['1a'].some(s=>s.id===record.id),false);
  assert.deepEqual(db.sql.prepare('SELECT record FROM raport_students WHERE id=?').get('student_test'),before);
});
test('master data API protects mutations and contact details by role',async()=>{
  const db=new Database(),env=db.env();
  db.sql.prepare("INSERT INTO raport_members (user_id,email,name,role) VALUES ('guru','teacher@example.org','Guru Uji','guru')").run();
  const body={kind:'teacher',id:'custom_teacher',operation:'save',expectedVersion:0,record:teacher()};
  assert.equal((await handleApi(request(body,'anonymous'),env)).status,401);
  assert.equal((await handleApi(request(body,'guru'),env)).status,403);
  assert.equal((await handleApi(request(body),env)).status,200);
  const staff=await handleApi(request(undefined,'guru'),env);
  assert.deepEqual((await json(staff)).teachers,[]);
  const owner=await json(await handleApi(request(),env));assert.ok(owner.teachers.some((t:any)=>t.email==='guru@example.org'));
  const foreign=new Request(request(body),{headers:{'Content-Type':'application/json',origin:'https://foreign.test','oai-authenticated-user-id':'owner','oai-authenticated-user-email':'lionxmumtaz@gmail.com'}});
  assert.equal((await handleApi(foreign,env)).status,403);
});
test('invalid classes, duplicate names, invalid contacts and unsafe subject IDs are rejected',async()=>{
  const db=new Database(),d=db.env().DB;
  await writeMasterData(d,{kind:'teacher',id:'one',expectedVersion:0,operation:'save',record:teacher('one')});
  for(const input of [
    {kind:'teacher',id:'two',record:teacher('two')},
    {kind:'teacher',id:'bad_email',record:{...teacher(),name:'Nama Baru',email:'broken'}},
    {kind:'subject',id:'invalid_class',record:{...subject(),classIds:['unknown']}},
    {kind:'subject',id:'__proto__',record:subject('__proto__')},
    {kind:'subject',id:'bad_kkm',record:{...subject(),kkm:101}},
  ])await assert.rejects(writeMasterData(d,{...input,expectedVersion:0,operation:'save'}),e=>e instanceof MasterDataError&&[400,409].includes(e.status));
});
test('teachers with an active login account cannot be silently removed or renamed',async()=>{
  const db=new Database(),d=db.env().DB,t=(await readMasterData(d)).teachers[0];
  db.sql.prepare('INSERT INTO raport_pin_accounts (id,name,login_name,slug,role,pin_hash,pin_salt,created_at) VALUES (?,?,?,?,?,?,?,?)').run('linked',t.name,t.name.toLowerCase(),'linked-slug','guru','a'.repeat(64),'b'.repeat(32),Date.now());
  await assert.rejects(writeMasterData(d,{kind:'teacher',id:t.id,expectedVersion:0,operation:'delete'}),e=>e instanceof MasterDataError&&e.status===409);
  await assert.rejects(writeMasterData(d,{kind:'teacher',id:t.id,expectedVersion:0,operation:'save',record:{...t,name:'Nama Berbeda'}}),e=>e instanceof MasterDataError&&e.status===409);
});
test('the last student can be created, updated, read and deleted persistently',async()=>{
  const db=new Database(),d=db.env().DB,owner={name:'Owner',role:'admin' as const,isSuperAdmin:true};
  await saveStudents(d,owner,[{kind:'upsert',student:{id:'last_student',classId:'1a',name:'Nama Awal',nisn:'1234567890',scores:{},keterangan:''}}]);
  await saveStudents(d,owner,[{kind:'identity',id:'last_student',name:'Nama Terbaru'}]);
  assert.equal(JSON.parse(String(db.sql.prepare('SELECT record FROM raport_students WHERE id=?').get('last_student')!.record)).name,'Nama Terbaru');
  await saveStudents(d,owner,[{kind:'delete',id:'last_student'}]);
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM raport_students').get()!.n,0);
});

test('class-specific subject names, groups and order persist without changing other classes',async()=>{
  const db=new Database(),d=db.env().DB;
  await writeMasterData(d,{kind:'subject',id:'curriculum_one',expectedVersion:0,operation:'save',record:{...subject('curriculum_one'),nameId:'Nama master satu',classIds:['4a','x-a-fd'],order:1,
    classSettings:{'4a':{order:2,nameId:'Nama dari rekap',nameAr:'لغة الاختبار',category:'pondok'}}}});
  await writeMasterData(d,{kind:'subject',id:'curriculum_two',expectedVersion:0,operation:'save',record:{...subject('curriculum_two'),nameId:'Nama master dua',classIds:['4a','x-a-fd'],order:2,
    classSettings:{'4a':{order:1,nameId:'Materi lisan',category:'lisan'}}}});
  const data=await readMasterData(d),selected={teachers:[],subjects:data.subjects.filter(s=>s.id.startsWith('curriculum_'))};
  const resolved=masterSubjectsForClasses(selected,INITIAL_CLASSES);
  assert.deepEqual(resolved['4a'].map(s=>s.id),['curriculum_two','curriculum_one']);
  assert.deepEqual(resolved['4a'].map(s=>s.category),['lisan','pondok']);
  assert.equal(resolved['4a'][1].nameId,'Nama dari rekap');assert.equal(resolved['4a'][1].nameAr,'لغة الاختبار');
  assert.deepEqual(resolved['x-a-fd'].map(s=>s.nameId),['Nama master satu','Nama master dua']);
  const baseline=getDefaultSubjectsForClass('4a');
  try {
    configureClassSubjects(resolved);
    assert.deepEqual(getSubjectsForClass('4a'),resolved['4a']);
    assert.deepEqual(getDefaultSubjectsForClass('4a'),baseline);
    const changed=getSubjectsForClass('4a');changed[0].nameId='Mutated copy';
    assert.notEqual(getSubjectsForClass('4a')[0].nameId,'Mutated copy');
  } finally {configureClassSubjects(undefined);}
});

test('invalid per-class curriculum settings fail before any database write',async()=>{
  const db=new Database(),d=db.env().DB;
  for(const classSettings of [{unknown:{order:1}},{'4a':{order:-1}},{'4a':{order:1,category:'invalid'}},{'4a':{order:1,nameId:''}}])
    await assert.rejects(writeMasterData(d,{kind:'subject',id:'class_settings_test',expectedVersion:0,operation:'save',record:{...subject(),classSettings}}),e=>e instanceof MasterDataError&&e.status===400);
  assert.equal(db.sql.prepare('SELECT count(*) AS n FROM raport_master_records').get()!.n,0);
});

test('roster order and spelling updates preserve NISN leading zeroes and existing scores',async()=>{
  const db=new Database(),d=db.env().DB,owner={name:'Owner',role:'admin' as const,isSuperAdmin:true};
  await saveStudents(d,owner,[{kind:'upsert',student:{id:'roster_order',classId:'4a',no:7,name:'Nama Lama',nisn:'0012345678',scores:{matematika:91},keterangan:''}}]);
  await saveStudents(d,owner,[{kind:'identity',id:'roster_order',name:'NAMA REKAP',no:2}]);
  const row=JSON.parse(String(db.sql.prepare('SELECT record FROM raport_students WHERE id=?').get('roster_order')!.record));
  assert.equal(row.no,2);assert.equal(row.name,'NAMA REKAP');assert.equal(row.nisn,'0012345678');assert.deepEqual(row.scores,{matematika:91});
  for(const no of [-1,1.5,10001])await assert.rejects(saveStudents(d,owner,[{kind:'identity',id:'roster_order',no}]));
});
