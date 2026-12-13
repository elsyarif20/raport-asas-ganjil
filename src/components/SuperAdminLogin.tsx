import { useState } from 'react';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
export function SuperAdminLogin() {
  const [name,setName]=useState('lionxmumtaz');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(event:React.FormEvent) {
    event.preventDefault();setBusy(true);setError('');
    try {
      const response=await fetch('/api/owner?action=login',{method:'POST',credentials:'same-origin',cache:'no-store',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim(),password})});
      const result=await response.json().catch(()=>null) as {ok?:boolean;error?:string}|null;
      if(!response.ok||!result?.ok)throw new Error(result?.error||'Belum dapat masuk. Silakan coba lagi.');
      setPassword('');window.location.assign('/');
    } catch(error) {setError(error instanceof Error?error.message:'Tidak dapat menghubungi server.');}
    finally {setBusy(false);}
  }
  return <div className="mt-6 space-y-5 text-left">
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <h2 className="flex items-center gap-2 font-bold text-emerald-950"><ShieldCheck size={20}/>Masuk Super Admin</h2>
      <p className="mt-2 text-sm leading-relaxed text-emerald-900">Gunakan nama akun dan password pemilik. Akun guru dan admin dikelola melalui dashboard.</p>
    </div>
    {error&&<p role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm font-semibold text-slate-700">Nama akun
        <input required autoComplete="username" minLength={3} maxLength={32} value={name} onChange={event=>setName(event.target.value)}
          className="mt-1.5 block w-full rounded-xl border border-slate-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500" placeholder="Nama akun pemilik"/>
      </label>
      <label className="block text-sm font-semibold text-slate-700">Password
        <div className="relative mt-1.5"><input required type={showPassword?'text':'password'} autoComplete="current-password" maxLength={128}
          value={password} onChange={event=>setPassword(event.target.value)} placeholder="Password Super Admin"
          className="block w-full rounded-xl border border-slate-300 py-3 pl-4 pr-12 text-base focus:outline-none focus:ring-2 focus:ring-emerald-500"/>
          <button type="button" aria-label={showPassword?'Sembunyikan password':'Tampilkan password'} onClick={()=>setShowPassword(!showPassword)}
            className="absolute right-1 top-1 rounded-lg p-2.5 text-slate-500">{showPassword?<EyeOff size={20}/>:<Eye size={20}/>}</button>
        </div>
      </label>
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-60">
        {busy?<Loader2 size={20} className="animate-spin"/>:<ShieldCheck size={20}/>} {busy?'Memeriksa akun…':'Masuk Super Admin'}
      </button>
    </form>
    <p className="text-center text-sm leading-relaxed text-slate-500">Password dan email kontak dapat diubah melalui menu Akun saya setelah masuk.</p>
  </div>;
}
