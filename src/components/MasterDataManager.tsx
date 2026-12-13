import React,{useEffect,useState} from 'react';
import { BookOpen, Loader2, Pencil, Plus, RefreshCw, Save, Search, Trash2, Users, X } from 'lucide-react';
import {administratorUnits} from '../utils/administratorScope';
import type { AdministratorScope, ClassItem } from '../types';
import type { MasterData, MasterRecord, SubjectMaster, TeacherMaster } from '../types/masterData';
import { getMasterData, saveMasterRecord } from '../services/masterDataApi';
interface Props {adminScope?:AdministratorScope;kind:'teacher'|'subject';classes:ClassItem[];beforeSave:()=>Promise<void>;onUpdated:(data:MasterData)=>void}
export function MasterDataManager({kind,classes,beforeSave,onUpdated,adminScope}:Props) {
  const [data,setData]=useState<MasterData|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [query,setQuery]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState('');
  const [draft,setDraft]=useState<MasterRecord|null>(null),[removing,setRemoving]=useState<MasterRecord|null>(null);
  const teacher=kind==='teacher',title=teacher?'Data guru':'Mata pelajaran';
  async function load(){setLoading(true);setError('');try{const result=await getMasterData();setData(result);onUpdated(result);}catch(e){setError(e instanceof Error?e.message:'Data belum dapat dimuat.');}finally{setLoading(false);}}
  useEffect(()=>{void load();},[kind]);
  function add() {
    setError('');setMessage('');
    setDraft(teacher?{kind:'teacher',id:'guru_'+crypto.randomUUID(),name:'',nip:'',email:'',phone:'',unit:adminScope&&adminScope!=='mukim'?administratorUnits(adminScope)[0]:'Semua',version:0}
      :{kind:'subject',id:'mapel_'+crypto.randomUUID(),nameId:'',nameAr:'',category:'umum',kkm:70,order:(data?.subjects.length??0)+1,classIds:[],version:0});
  }
  function editSubject(record:SubjectMaster,change:Partial<Pick<SubjectMaster,'nameId'|'nameAr'|'category'>>) {
    const classSettings=record.classSettings?Object.fromEntries(Object.entries(record.classSettings).map(([id,settings])=>[id,{...settings,...change}])):undefined;
    setDraft({...record,...change,...(classSettings?{classSettings}:{})});
  }
  async function commit(record:MasterRecord,operation:'save'|'delete') {
    setBusy(true);setError('');setMessage('');
    try{await beforeSave();const result=await saveMasterRecord(record,operation);setData(result);onUpdated(result);setDraft(null);setRemoving(null);setMessage(operation==='delete'?'Data berhasil dihapus.':'Data berhasil disimpan.');}
    catch(e){setError(e instanceof Error?e.message:'Perubahan belum tersimpan.');}
    finally{setBusy(false);}
  }
  const rows=(teacher?data?.teachers:data?.subjects)??[];
  const filtered=rows.filter(r=>(r.kind==='teacher'?[r.name,r.nip,r.email,r.phone,r.unit]:[r.nameId,r.nameAr,r.category]).join(' ').toLowerCase().includes(query.toLowerCase()));
  const input='mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500';
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-white p-5 sm:p-7">
      <div><h1 className="flex items-center gap-3 text-2xl font-bold text-slate-900">{teacher?<Users className="text-emerald-700"/>:<BookOpen className="text-emerald-700"/>}{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{teacher?'Kelola identitas dan kontak guru.':'Kelola nama mapel, KKM, kategori, dan kelas yang menggunakannya.'}</p>
        <p className="mt-2 text-sm font-semibold text-emerald-800">{rows.length} data tersimpan</p>
      </div>
      <div className="flex gap-2"><button type="button" disabled={loading||busy} onClick={()=>void load()} className="rounded-xl border border-slate-300 p-3" aria-label="Muat ulang data"><RefreshCw size={20}/></button>
        <button type="button" disabled={!data||busy} onClick={add} className="flex items-center gap-2 rounded-xl bg-emerald-800 px-4 py-3 font-semibold text-white disabled:opacity-50"><Plus size={19}/>Tambah {teacher?'guru':'mapel'}</button></div>
    </div>
    {message&&<p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p>}
    {error&&<div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button type="button" onClick={()=>void load()} className="ml-3 underline">Muat ulang</button></div>}
    {draft&&<form onSubmit={e=>{e.preventDefault();void commit(draft,'save');}} className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-slate-900">{draft.version===0&&!rows.some(r=>r.id===draft.id)?'Tambah':'Ubah'} {teacher?'guru':'mata pelajaran'}</h2>
        <button disabled={busy} type="button" aria-label="Tutup formulir" onClick={()=>setDraft(null)} className="rounded-lg p-2"><X size={22}/></button></div>
      {draft.kind==='teacher'?<div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Nama guru<input required maxLength={200} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} className={input}/></label>
        <label className="text-sm font-semibold text-slate-700">NIP / kode guru<input maxLength={50} value={draft.nip} onChange={e=>setDraft({...draft,nip:e.target.value})} className={input}/></label>
        <label className="text-sm font-semibold text-slate-700">Unit<select value={draft.unit} onChange={e=>setDraft({...draft,unit:e.target.value as TeacherMaster['unit']})} className={input}>{(adminScope&&adminScope!=='mukim'?administratorUnits(adminScope):['Semua','SMP','SMA','TMMIA']).map(v=><option key={v}>{v}</option>)}</select></label>
        <label className="text-sm font-semibold text-slate-700">Email (opsional)<input type="email" maxLength={254} value={draft.email} onChange={e=>setDraft({...draft,email:e.target.value})} className={input}/></label>
        <label className="text-sm font-semibold text-slate-700">Nomor telepon (opsional)<input type="tel" maxLength={40} value={draft.phone} onChange={e=>setDraft({...draft,phone:e.target.value})} className={input}/></label>
      </div>:<div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-semibold text-slate-700">Nama mata pelajaran<input required maxLength={150} value={draft.nameId} onChange={e=>editSubject(draft,{nameId:e.target.value})} className={input}/></label>
        <label className="text-sm font-semibold text-slate-700">Nama Arab (opsional)<input dir="auto" maxLength={200} value={draft.nameAr} onChange={e=>editSubject(draft,{nameAr:e.target.value})} className={input}/></label>
        <label className="text-sm font-semibold text-slate-700">Kategori<select value={draft.category} onChange={e=>editSubject(draft,{category:e.target.value as SubjectMaster['category']})} className={input}><option value="umum">Umum</option><option value="pondok">Kepondokan</option><option value="lisan">Lisan</option></select></label>
        <label className="text-sm font-semibold text-slate-700">KKM<input type="number" min={0} max={100} required value={draft.kkm} onChange={e=>setDraft({...draft,kkm:Number(e.target.value)})} className={input}/></label>
        <label className="text-sm font-semibold text-slate-700">Urutan mapel baru<input type="number" min={1} max={9999} required value={draft.order} onChange={e=>setDraft({...draft,order:Number(e.target.value)})} className={input}/></label>
        <fieldset className="sm:col-span-2"><legend className="text-sm font-semibold text-slate-700">Digunakan pada kelas</legend>
          <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={()=>setDraft({...draft,classIds:classes.filter(c=>c.id!=='all').map(c=>c.id)})} className="rounded-lg border px-3 py-2 text-sm">Pilih semua</button><button type="button" onClick={()=>setDraft({...draft,classIds:[]})} className="rounded-lg border px-3 py-2 text-sm">Kosongkan</button></div>
          <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-3">{classes.filter(c=>c.id!=='all').map(c=><label key={c.id} className="flex items-center gap-2 rounded-lg p-2 text-sm"><input type="checkbox" checked={draft.classIds.includes(c.id)} onChange={e=>setDraft({...draft,classIds:e.target.checked?[...draft.classIds,c.id]:draft.classIds.filter(id=>id!==c.id)})}/>{c.nameLatin}</label>)}</div>
        </fieldset>
      </div>}
      <div className="mt-6 flex flex-wrap gap-3"><button disabled={busy} type="submit" className="flex items-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy?<Loader2 size={19} className="animate-spin"/>:<Save size={19}/>}Simpan data</button><button disabled={busy} type="button" onClick={()=>setDraft(null)} className="rounded-xl border border-slate-300 px-5 py-3 font-semibold">Batal</button></div>
    </form>}
    {removing&&<div role="alertdialog" aria-modal="true" aria-labelledby="delete-master-title" className="rounded-2xl border border-rose-300 bg-rose-50 p-5">
      <h2 id="delete-master-title" className="font-bold text-rose-950">Hapus {removing.kind==='teacher'?removing.name:removing.nameId}?</h2>
      <p className="mt-2 text-sm text-rose-900">{teacher?'Data guru akan dihapus dari daftar aktif.':'Mapel akan dihapus dari daftar aktif dan kelas terkait. Nilai yang sudah tersimpan tetap dipertahankan.'}</p>
      <div className="mt-4 flex gap-3"><button disabled={busy} onClick={()=>void commit(removing,'delete')} className="rounded-xl bg-rose-800 px-4 py-3 font-semibold text-white">{busy?'Menghapus…':'Ya, hapus'}</button><button disabled={busy} onClick={()=>setRemoving(null)} className="rounded-xl border border-rose-300 bg-white px-4 py-3 font-semibold">Batal</button></div>
    </div>}
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <label className="relative block"><Search className="absolute left-3 top-3.5 text-slate-400" size={20}/><input aria-label={'Cari '+title.toLowerCase()} value={query} onChange={e=>setQuery(e.target.value)} placeholder={'Cari '+title.toLowerCase()+'…'} className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-base"/></label>
      {loading?<p role="status" className="flex items-center gap-2 py-8 text-slate-600"><Loader2 className="animate-spin" size={20}/>Memuat data…</p>:<div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b bg-slate-50 text-slate-700"><tr><th className="p-3">{teacher?'Nama guru':'Mata pelajaran'}</th><th className="p-3">{teacher?'Unit / NIP':'Kategori / KKM'}</th><th className="p-3">{teacher?'Kontak':'Kelas'}</th><th className="p-3">Tindakan</th></tr></thead>
        <tbody>{filtered.map(row=><tr key={row.id} className="border-b border-slate-100"><td className="p-3 font-semibold text-slate-900">{row.kind==='teacher'?row.name:<>{row.nameId}{row.nameAr&&<p dir="auto" className="mt-1 font-normal text-slate-600">{row.nameAr}</p>}</>}</td><td className="p-3">{row.kind==='teacher'?<>{row.unit}{row.nip&&<p className="mt-1 text-slate-500">{row.nip}</p>}</>:<>{row.category}<p className="mt-1 text-slate-500">KKM {row.kkm}</p></>}</td><td className="p-3 text-slate-600">{row.kind==='teacher'?<>{row.email||'—'}<p className="mt-1">{row.phone}</p></>:row.classIds.length+' kelas'}</td><td className="p-3"><div className="flex gap-2"><button disabled={busy||(row.kind==='teacher'&&row.readOnly)} type="button" title={row.kind==='teacher'&&row.readOnly?'Guru lintas cakupan dikelola Super Admin':undefined} aria-label={'Ubah '+(row.kind==='teacher'?row.name:row.nameId)} onClick={()=>{setDraft(structuredClone(row));setRemoving(null);setError('');setMessage('');}} className="flex items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 font-semibold text-emerald-800"><Pencil size={16}/>Ubah</button><button disabled={busy||(row.kind==='teacher'&&row.readOnly)} type="button" aria-label={'Hapus '+(row.kind==='teacher'?row.name:row.nameId)} onClick={()=>{setRemoving(row);setDraft(null);setError('');}} className="rounded-lg border border-rose-200 p-2 text-rose-800"><Trash2 size={18}/></button></div></td></tr>)}</tbody></table>
        {!filtered.length&&<p className="py-8 text-center text-slate-500">Belum ada data yang sesuai.</p>}</div>}
    </div>
  </section>;
}
