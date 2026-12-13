import {administratorScopeLabel} from './administratorScope.js';
type AccountRole={role?:string;isSuperAdmin?:boolean;adminScope?:unknown};

export function canManageAdministratorAccounts(user:AccountRole|null|undefined):boolean{
  return user?.role==='admin'&&user.isSuperAdmin===true;
}

export function accountRoleLabel(user:AccountRole):string{
  if(canManageAdministratorAccounts(user))return 'Super Admin';
  return user.role==='admin'?administratorScopeLabel(user.adminScope):user.role==='wali_kelas'?'Wali kelas':'Guru';
}
