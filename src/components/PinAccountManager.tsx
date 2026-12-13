import {ADMINISTRATOR_SCOPES,administratorScopeLabel} from '../utils/administratorScope';
import React, { useEffect, useState } from 'react';
import { KeyRound, Plus, Loader2, Copy, Download } from 'lucide-react';
import { getPinAccounts, getPinBulkCandidates, savePinAccount, recoverPinAccount, setPinAccountActive, setPinAccountsActive, type PinAccount } from '../services/raportApi';
import type { AdministratorScope, PinBulkCandidate, PinBulkResult, UserRole } from '../types';
import { PinBulkAccounts } from './PinBulkAccounts';
import { downloadPinBulkExcel } from '../utils/pinBulkExport';
const roles={guru:'Guru',wali_kelas:'Wali kelas',admin:'Administrator'};
interface Form {id?:string;name:string;role:UserRole;resetPin:boolean;adminScope?:AdministratorScope;staffScope?:AdministratorScope|''}
const emptyForm:Form={name:'',role:'guru',resetPin:false};
export function PinAccountManager({revision=0}:{revision?:number}) {
  const [accounts,setAccounts]=useState<PinAccount[]>([]);
  const [candidateRevision,setCandidateRevision]=useState(0);
  const [candidates,setCandidates]=useState<PinBulkCandidate[]>([]);
  const [adminCount,setAdminCount]=useState(0),[maxAdmins,setMaxAdmins]=useState(3);
  const [coreAdmins,setCoreAdmins]=useState<Array<{scope:AdministratorScope;name:string}>>([]);
  const [canManageAdministrators,setCanManageAdministrators]=useState(false);
  const [accessLoaded,setAccessLoaded]=useState(false);
  const [form,setForm]=useState<Form>(emptyForm),[busy,setBusy]=useState(false);
  const [error,setError]=useState(''),[message,setMessage]=useState('');
  const [selectedLink,setSelectedLink]=useState<PinAccount|null>(null);
  const [generated,setGenerated]=useState<PinBulkResult['created']>([]);
  const [mode,setMode]=useState<'bulk'|'single'>('bulk');
  const [bulkAction,setBulkAction]=useState<'activate'|'deactivate'|null>(null);
  const [checked,setChecked]=useState<string[]>([]);
  const [accountFilter,setAccountFilter]=useState('');
  const staff=accounts.filter(account=>!account.isSelf&&(account.role==='guru'||account.role==='wali_kelas'));
  const eligible=staff.filter(account=>(account.active!==false)===(bulkAction==='deactivate'));
  const bulkLabel=bulkAction==='activate'?'Aktifkan':'Nonaktifkan';
  const visible=eligible.filter(account=>[account.name,roles[account.role],account.staffScope?administratorScopeLabel(account.staffScope):''].join(' ').toLocaleLowerCase('id').includes(accountFilter.trim().toLocaleLowerCase('id')));
  const selection=eligible.filter(account=>checked.includes(account.id));
  const previousRole=accounts.find(account=>account.id===form.id)?.role;
  const options=candidates.filter(row=>form.role==='admin'||form.role==='guru'||row.role==='wali_kelas');
  async function refresh() {
    const data=await getPinAccounts();
    setAccounts(data.accounts);setCoreAdmins(data.administratorScopes??[]);setAdminCount(data.adminCount);setMaxAdmins(data.maxAdmins);setCanManageAdministrators(data.canManageAdministrators===true);setAccessLoaded(true);setCandidateRevision(value=>value+1);
  }
  useEffect(()=>{refresh().catch(error=>setError(error.message));},[revision]);
  useEffect(()=>{let active=true;if(canManageAdministrators)getPinBulkCandidates(form.role==='admin'?undefined:form.staffScope).then(data=>{if(active)setCandidates(data.candidates);}).catch(error=>{if(active)setError(error.message);});else setCandidates([]);return()=>{active=false;};},[canManageAdministrators,form.staffScope,form.role,candidateRevision]);
  async function submit(event:React.FormEvent) {
    event.preventDefault();
    if(!canManageAdministrators){setError('Pembuatan dan perubahan akun khusus Super Admin.');return;}
    setBusy(true);setError('');setMessage('');setGenerated([]);
    try {
      const saved=await savePinAccount(form);
      const detail=candidates.find(row=>row.name===saved.account.name);
      if(saved.pin)setGenerated([{...saved.account,pin:saved.pin,classNames:saved.account.role==='admin'?[administratorScopeLabel(saved.account.adminScope)]:saved.account.staffScope?[administratorScopeLabel(saved.account.staffScope).split(' · ')[1]]:detail?.classNames??[],subjectNames:saved.account.role==='admin'?['Semua mapel']:detail?.subjectNames??[]}]);
      setSelectedLink(saved.account);await refresh();setForm(emptyForm);
      setMessage(saved.pin?'Akun tersimpan dengan PIN otomatis. Unduh Excel untuk membagikan PIN dan link masuk.':'Peran akun tersimpan. PIN dan link tetap sama. Pemilik akun perlu masuk ulang.');
    }catch(error){setError(error instanceof Error?error.message:'Akun gagal disimpan.');}finally{setBusy(false);}
  }
  async function copy(account:PinAccount) {
    if(account.active===false)return;
    setSelectedLink(account);setError('');
    try{await navigator.clipboard.writeText(new URL(account.path,window.location.origin).href);setMessage('Link '+account.name+' berhasil disalin.');}catch{setMessage('Salin alamat pada kolom link masuk.');}
  }
  function chooseBulk(action:'activate'|'deactivate'){
    setBulkAction(value=>value===action?null:action);setChecked([]);setAccountFilter('');
  }
  async function changeStatus(targets:PinAccount[],enabled:boolean,bulk:boolean) {
    if(!canManageAdministrators||busy||!targets.length||targets.length>75)return;
    const label=enabled?'Aktifkan':'Nonaktifkan';
    const names=targets.map(account=>account.name).slice(0,5).join(', ');
    const more=targets.length>5?` dan ${targets.length-5} akun lainnya`:'';
    const effect=enabled?'PIN dan tautan sebelumnya dapat digunakan lagi. Pengguna harus masuk ulang.':'Akses PIN dan tautan berhenti sementara, dan sesi yang masih terbuka berakhir. Data rapor dan akun tetap tersimpan.';
    if(!window.confirm(`${label} ${targets.length} akun: ${names}${more}? ${effect}`))return;
    const ids=targets.map(account=>account.id);
    setBusy(true);setError('');setMessage('');
    try{
      const result=bulk?await setPinAccountsActive(ids,enabled):await setPinAccountActive(ids[0],enabled);
      setAccounts(value=>value.map(account=>ids.includes(account.id)?{...account,active:enabled}:account));
      if(!enabled){
        if(selectedLink&&ids.includes(selectedLink.id))setSelectedLink(null);
        if(form.id&&ids.includes(form.id))setForm(emptyForm);
        setGenerated(value=>value.filter(account=>!ids.includes(account.id)));
      }
      setChecked([]);setBulkAction(null);
      setMessage(`${result.count} akun sudah ${enabled?'diaktifkan':'dinonaktifkan'}.`);
      try{await refresh();}catch{setError('Status akun sudah tersimpan, tetapi daftar belum dapat dimuat ulang.');}
    }catch(error){setError(error instanceof Error?error.message:'Gagal mengubah status akun.');}finally{setBusy(false);}
  }
  async function recover(account:PinAccount,action:'resetPin'|'repairLink'){
    const question=action==='resetPin'?'Buat PIN baru untuk '+account.name+'? PIN lama dan seluruh sesi masuk akan dinonaktifkan.':'Perbaiki tautan masuk '+account.name+'? Tautan lama dan sesi masuk akan dinonaktifkan. PIN tetap sama.';
    if(!window.confirm(question))return;
    setBusy(true);setError('');setMessage('');setGenerated([]);
    try{
      const result=await recoverPinAccount(account.id,action);setSelectedLink(result.account);
      if(result.pin)setGenerated([{...result.account,pin:result.pin,classNames:[result.account.staffScope?administratorScopeLabel(result.account.staffScope).split(' · ')[1]:'Sesuai penugasan'],subjectNames:['Sesuai penugasan']}]);
      await refresh();setMessage(action==='resetPin'?'PIN baru berhasil dibuat. Unduh Excel PIN dan bagikan kepada pemilik akun. Link tetap sama.':'Tautan berhasil diperbaiki. Salin link baru untuk pemilik akun. PIN tetap sama dan link lama tidak berlaku.');
    }catch(error){setError(error instanceof Error?error.message:'Pemulihan akses belum berhasil.');}finally{setBusy(false);}
  }
  function edit(account:PinAccount){setMode('single');setForm({id:account.id,name:account.name,role:account.role,resetPin:false,adminScope:account.adminScope,staffScope:account.staffScope??''});setError('');setMessage('');}
  return <section aria-label="Akun nama dan PIN" className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="flex items-center gap-2 text-lg font-bold"><KeyRound size={20} className="text-emerald-700"/>Akun nama & PIN</h3><p className="mt-1 text-sm text-slate-600">{canManageAdministrators?'Super Admin membuat akun, PIN awal, dan tautan seluruh guru/wali kelas.':'Pulihkan tautan atau PIN akun guru/wali kelas yang sudah dibuat Super Admin.'}</p></div><span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">{canManageAdministrators?`Administrator inti ${adminCount}/${maxAdmins}`:'Akun guru & wali kelas'}</span></div>
    {canManageAdministrators&&<div className="grid gap-3 sm:grid-cols-3" aria-label="Tiga Administrator inti">{ADMINISTRATOR_SCOPES.map(scope=><div key={scope.id} className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-950">{scope.label}</p><p className="mt-2 text-sm text-slate-700">{coreAdmins.find(row=>row.scope===scope.id)?.name??'Belum ditetapkan'}</p></div>)}<p className="text-sm text-slate-600 sm:col-span-3">Super Admin mengakses seluruh program dan tidak termasuk tiga slot ini. Tetapkan Administrator inti melalui Satu akun / ubah peran.</p></div>}
    {canManageAdministrators&&<div className="flex gap-2" aria-label="Cara membuat akun">{(['bulk','single'] as const).map(value=><button key={value} type="button" aria-pressed={mode===value} onClick={()=>setMode(value)} className={`rounded-lg border px-4 py-2.5 text-sm font-semibold ${mode===value?'border-emerald-800 bg-emerald-800 text-white':'border-slate-300'}`}>{value==='bulk'?'Buat massal':'Satu akun / ubah peran'}</button>)}</div>}
    {!canManageAdministrators&&accessLoaded&&<p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">Pembuatan akun dan tautan awal seluruh guru/wali kelas khusus Super Admin. Administrator hanya memulihkan akun yang sudah ada dalam cakupannya: menyalin tautan, mereset PIN, atau memperbaiki link yang bermasalah. Perubahan nama, peran, cakupan, dan penonaktifan akun ditangani Super Admin.</p>}
    {canManageAdministrators&&(mode==='bulk'?(accessLoaded?<PinBulkAccounts adminCount={adminCount} maxAdmins={maxAdmins} canManageAdministrators={canManageAdministrators} onCreated={refresh}/>:<p role="status" className="text-sm text-slate-600">Memuat hak akses akun…</p>):<form onSubmit={submit} className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">Peran akun<select value={form.role} onChange={event=>setForm({...form,role:event.target.value as UserRole,...(!form.id?{name:''}:{})})} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base"><option value="guru">Guru</option><option value="wali_kelas">Wali kelas</option>{canManageAdministrators&&<option value="admin" disabled={adminCount>=maxAdmins&&previousRole!=='admin'}>Administrator</option>}</select></label>
      <label className="text-sm font-semibold">Pilih dari data guru<select required value={form.name} onChange={event=>setForm({...form,name:event.target.value})} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base"><option value="">Pilih nama guru</option>{options.map(row=><option key={row.name} value={row.name} disabled={!form.id&&row.exists}>{row.name}{!form.id&&row.exists?' · Akun sudah ada':''}</option>)}</select></label>
      {form.role==='admin'&&canManageAdministrators&&<label className="text-sm font-semibold sm:col-span-2">Cakupan Administrator inti<select required value={form.adminScope??''} onChange={event=>setForm({...form,adminScope:event.target.value as AdministratorScope})} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base"><option value="">Pilih salah satu cakupan</option>{ADMINISTRATOR_SCOPES.map(scope=><option key={scope.id} value={scope.id}>{scope.label}{coreAdmins.some(row=>row.scope===scope.id)?' · Sudah terisi':''}</option>)}</select></label>}
      {form.role!=='admin'&&<label className="text-sm font-semibold sm:col-span-2">Cakupan tautan guru/wali kelas<select value={form.staffScope??''} onChange={event=>setForm({...form,staffScope:event.target.value as AdministratorScope|''})} className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base"><option value="">Semua penugasan · lintas program dikelola Super Admin</option>{ADMINISTRATOR_SCOPES.map(scope=><option key={scope.id} value={scope.id}>{scope.label.split(' · ')[1]}</option>)}</select><span className="mt-2 block font-normal text-slate-600">Pilih satu cakupan agar Administrator bagian tersebut dapat memulihkan link dan PIN.</span></label>}
      <p className="text-sm text-slate-600 sm:col-span-2">{form.id?'PIN baru otomatis dibuat saat pengangkatan Administrator atau perubahan cakupan akun. Untuk perubahan lain, PIN tetap kecuali reset dipilih.':'PIN unik 8 digit dibuat otomatis. Unduh Excel setelah akun dibuat.'} Tersedia tiga cakupan Administrator inti, di luar Super Admin.</p>
      {form.id&&<label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.resetPin} onChange={event=>setForm({...form,resetPin:event.target.checked})} className="mt-0.5 h-4 w-4 accent-emerald-700"/><span>Buat ulang PIN otomatis jika pemilik akun lupa. PIN lama dan seluruh sesi masuk akan dinonaktifkan.</span></label>}
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button disabled={busy} type="submit" className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-5 py-3 font-semibold text-white disabled:opacity-60">{busy?<Loader2 size={18} className="animate-spin"/>:<Plus size={18}/>} {form.id?'Simpan perubahan':'Buat akun & PIN otomatis'}</button>{form.id&&<button type="button" onClick={()=>setForm(emptyForm)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Batal ubah</button>}</div>
    </form>)}
    {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {message&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
    {!!generated.length&&<button type="button" onClick={()=>downloadPinBulkExcel(generated).catch(()=>setError('Unduhan Excel belum berhasil. Coba kembali.'))} className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-3 text-sm font-semibold text-white"><Download size={18}/>Unduh Excel PIN otomatis</button>}
    {selectedLink&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="font-semibold text-emerald-950">Link masuk {selectedLink.name}</p><div className="mt-3 flex flex-col gap-2 sm:flex-row"><input aria-label={'Link PIN untuk '+selectedLink.name} readOnly value={new URL(selectedLink.path,window.location.origin).href} onFocus={event=>event.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-sm"/><button type="button" onClick={()=>copy(selectedLink)} className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white"><Copy size={16}/>Salin link masuk</button></div></div>}
    {canManageAdministrators&&staff.length>0&&<div className="space-y-3">
      <div className="flex flex-wrap gap-2" aria-label="Ubah status massal">
        <button type="button" aria-expanded={bulkAction==='activate'} disabled={busy} onClick={()=>chooseBulk('activate')} className="min-h-11 rounded-lg border border-emerald-300 px-4 py-2 text-sm font-semibold text-emerald-800">Aktifkan massal</button>
        <button type="button" aria-expanded={bulkAction==='deactivate'} disabled={busy} onClick={()=>chooseBulk('deactivate')} className="min-h-11 rounded-lg border border-rose-300 px-4 py-2 text-sm font-semibold text-rose-800">Nonaktifkan massal</button>
      </div>
      {bulkAction&&<div className="space-y-3 rounded-xl border border-slate-200 p-4" aria-label={bulkLabel+' massal'}>
        <p className="text-sm text-slate-700">Tampilkan akun guru dan wali kelas yang {bulkAction==='activate'?'nonaktif':'aktif'}. Maksimal 75 per proses. Administrator inti tidak ikut perubahan massal.</p>
        <label className="block text-sm font-semibold">Cari akun<input value={accountFilter} onChange={event=>setAccountFilter(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-base" placeholder="Nama, peran, atau program"/></label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={busy||visible.length===0||new Set([...checked,...visible.map(account=>account.id)]).size>75} onClick={()=>setChecked([...new Set([...checked,...visible.map(account=>account.id)])])} className="rounded border px-2 py-2 text-sm disabled:opacity-50">Pilih yang tampil</button>
          <button type="button" disabled={busy||!checked.length} onClick={()=>setChecked([])} className="rounded border px-2 py-2 text-sm disabled:opacity-50">Hapus pilihan</button>
          <span aria-live="polite" className="text-sm text-slate-700">{selection.length} dipilih</span>
        </div>
        {!visible.length&&<p className="text-sm text-slate-600">Tidak ada akun yang cocok.</p>}
        <div className="max-h-64 divide-y overflow-y-auto">{visible.map(account=><label key={account.id} className="flex min-h-11 items-center gap-2 py-2 text-sm">
          <input type="checkbox" checked={checked.includes(account.id)} disabled={busy||(!checked.includes(account.id)&&checked.length>=75)} onChange={event=>setChecked(event.target.checked?[...checked,account.id]:checked.filter(id=>id!==account.id))} className="h-4 w-4 accent-rose-700"/>
          <span>{account.name} · {roles[account.role]}{account.staffScope?' · '+administratorScopeLabel(account.staffScope).split(' · ')[1]:''}</span>
        </label>)}</div>
        <button type="button" disabled={busy||!selection.length} onClick={()=>changeStatus(selection,bulkAction==='activate',true)} className={`min-h-11 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${bulkAction==='activate'?'bg-emerald-800':'bg-rose-800'}`}>{bulkLabel} {selection.length} akun terpilih</button>
      </div>}
    </div>}
    <div className="divide-y divide-slate-200">
      {accounts.map(account=>{
        const active=account.active!==false;
        return <div key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0">
            <p className="break-words text-base font-semibold">{account.name}{account.isSelf?' (Anda)':''}</p>
            <p className="mt-1 text-sm text-slate-600">{account.role==='admin'?administratorScopeLabel(account.adminScope):roles[account.role]}{account.staffScope?' · '+administratorScopeLabel(account.staffScope).split(' · ')[1]:''} · <span className={active?'text-emerald-800':'text-rose-800'}>{active?'Aktif':'Nonaktif'}</span></p>
          </div>
          <div className="flex flex-wrap gap-2">
            {active&&<button type="button" disabled={busy} onClick={()=>copy(account)} aria-label={'Salin link '+account.name} className="inline-flex items-center gap-2 rounded-lg border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800"><Copy size={15}/>Salin link</button>}
            {account.isSelf?<p className="self-center text-sm text-slate-600">Ganti PIN melalui Ubah PIN saya.</p>:<>
              {active&&account.role!=='admin'&&<>
                <button type="button" disabled={busy} onClick={()=>recover(account,'resetPin')} aria-label={'Reset PIN '+account.name} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Reset PIN</button>
                <button type="button" disabled={busy} onClick={()=>recover(account,'repairLink')} aria-label={'Perbaiki link '+account.name} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Perbaiki link</button>
              </>}
              {canManageAdministrators&&<>
                {active&&<button type="button" disabled={busy} onClick={()=>edit(account)} aria-label={'Ubah akun PIN '+account.name} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">Ubah</button>}
                <button type="button" disabled={busy} onClick={()=>changeStatus([account],!active,false)} aria-label={(active?'Nonaktifkan':'Aktifkan')+' akun PIN '+account.name} className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-semibold ${active?'border-rose-200 text-rose-700':'border-emerald-200 text-emerald-800'}`}>{active?'Nonaktifkan':'Aktifkan'}</button>
              </>}
            </>}
          </div>
        </div>;
      })}
      {!accounts.length&&<p className="py-4 text-sm text-slate-500">Belum ada akun yang dapat dikelola. Pembuatan akun guru/wali kelas dilakukan Super Admin.</p>}
    </div>
  </section>;
}
