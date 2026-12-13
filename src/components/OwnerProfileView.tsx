import { useState } from 'react';
import { KeyRound, Loader2, Save } from 'lucide-react';
import type { AuthUser } from '../types';
export function OwnerProfileView({user,onUpdated,beforeSave}:{
  user:AuthUser;onUpdated:(user:AuthUser)=>void;beforeSave:()=>Promise<void>;
}) {
  const [name,setName]=useState(user.name),[email,setEmail]=useState(user.email??'');
  const [currentPassword,setCurrentPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[confirmPassword,setConfirmPassword]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  async function save(event:React.FormEvent) {
    event.preventDefault();setBusy(true);setError('');setMessage('');
    try {
      await beforeSave();
      const response=await fetch('/api/owner?action=profile',{method:'POST',cache:'no-store',credentials:'same-origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,currentPassword,newPassword,confirmPassword})});
      const result=await response.json().catch(()=>null) as {ok?:boolean;error?:string;profile?:AuthUser}|null;
      if(!response.ok||!result?.ok)throw new Error(result?.error||'Profil belum dapat disimpan.');
      onUpdated(result.profile);setCurrentPassword('');setNewPassword('');setConfirmPassword('');
      setMessage('Profil tersimpan. Gunakan password terbaru saat masuk kembali.');
    } catch(error){setError(error instanceof Error?error.message:'Tidak dapat menghubungi server.');}
    finally{setBusy(false);}
  }
  const inputClass='mt-1.5 block w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500';
  return <section className="mx-auto w-full max-w-2xl rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
    <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><KeyRound className="text-emerald-700"/>Akun saya</h1>
    <p className="mt-3 text-sm leading-relaxed text-slate-600">Nama akun untuk masuk: <strong>{user.username}</strong>. Email kontak bersifat opsional.</p>
    {user.requirePasswordChange&&<p role="status" className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Ganti password awal dengan password pilihan Anda untuk menyelesaikan pengaturan akun.</p>}
    {message&&<p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p>}
    {error&&<p role="alert" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    <form onSubmit={save} className="mt-6 space-y-5">
      <label className="block text-sm font-semibold text-slate-700">Nama tampilan<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" className={inputClass}/></label>
      <label className="block text-sm font-semibold text-slate-700">Email kontak (opsional)<input type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="Boleh dikosongkan" className={inputClass}/></label>
      <label className="block text-sm font-semibold text-slate-700">Password saat ini<input required type="password" maxLength={128} autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} className={inputClass}/></label>
      <label className="block text-sm font-semibold text-slate-700">Password baru<input required={Boolean(user.requirePasswordChange)} type="password" minLength={12} maxLength={128} autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} placeholder="Minimal 12 karakter" className={inputClass}/></label>
      <label className="block text-sm font-semibold text-slate-700">Ulangi password baru<input required={Boolean(newPassword)} type="password" minLength={12} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} className={inputClass}/></label>
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-60">{busy?<Loader2 size={20} className="animate-spin"/>:<Save size={20}/>} {busy?'Menyimpan…':'Simpan akun'}</button>
    </form>
  </section>;
}
