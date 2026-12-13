import type { MasterData, MasterRecord } from '../types/masterData';
import type { ClassItem, Subject } from '../types';
import { getDefaultSubjectsForClass } from '../data/curriculumSubjects';
export async function getMasterData():Promise<MasterData> {
  const response=await fetch('/api/raport?action=master-data',{cache:'no-store'});
  const data=await response.json() as MasterData&{error?:string};
  if(!response.ok)throw new Error(data.error??'Data master belum dapat dimuat.');
  return data;
}
export async function saveMasterRecord(record:MasterRecord,operation:'save'|'delete'='save'):Promise<MasterData> {
  const response=await fetch('/api/raport?action=master-data',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({kind:record.kind,id:record.id,expectedVersion:record.version,operation,record})});
  const result=await response.json() as {data:MasterData;error?:string};
  if(!response.ok)throw new Error(result.error??'Data master belum dapat disimpan.');
  return result.data;
}
export function masterSubjectsForClasses(data:MasterData,classes:ClassItem[]) {
  return Object.fromEntries(classes.filter(c=>c.id!=='all').map(item=>{
    const order=new Map(getDefaultSubjectsForClass(item.id).map(s=>[s.id,s.order]));
    return [item.id,data.subjects.filter(s=>s.classIds.includes(item.id)).map((s):Subject=>{
      const settings=s.classSettings?.[item.id];
      return {id:s.id,nameId:settings?.nameId??s.nameId,nameAr:settings?.nameAr??s.nameAr,
        category:settings?.category??s.category,kkm:settings?.kkm??s.kkm,order:settings?.order??order.get(s.id)??s.order};
    }).sort((a,b)=>a.order-b.order||a.nameId.localeCompare(b.nameId,'id')).map((s,i)=>({...s,order:i+1}))];
  }));
}
