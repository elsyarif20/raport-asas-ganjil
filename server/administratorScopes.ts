import type { AccountIdentity } from './access.js';
import { permissions } from './access.js';
import type { AdministratorScope } from '../src/types.js';
import { validAdministratorScope } from '../src/utils/administratorScope.js';

export async function readAdministratorScope(db: D1Database, accountKey: string) {
  return (await db.prepare('SELECT scope FROM raport_administrator_scopes WHERE account_key=?').bind(accountKey).first<{scope:AdministratorScope}>())?.scope;
}
export function administratorScopeCommands(db: D1Database, accountKey: string, scope?: AdministratorScope): D1PreparedStatement[] {
  return [db.prepare('DELETE FROM raport_administrator_scopes WHERE account_key=?').bind(accountKey),
    ...(scope ? [db.prepare('INSERT INTO raport_administrator_scopes(scope,account_key) VALUES(?,?)').bind(scope,accountKey)] : [])];
}
export function canManageStaffInScope(operator: AccountIdentity, target: AccountIdentity): boolean {
  if (operator.role !== 'admin' || !['guru','wali_kelas'].includes(target.role)) return false;
  if (operator.isSuperAdmin === true) return true;
  if (!validAdministratorScope(operator.adminScope)) return false;
  if(target.staffScope&&target.staffScope!==operator.adminScope)return false;
  const ids = permissions(target).user.assignedClassIds ?? [];
  const access = permissions(operator);
  return ids.length > 0 && ids.every(id => access.canRead(id));
}
// Reassignment by Super Admin invalidates an in-flight write under the previous scope.
export function protectAdministratorScope(db: D1Database, operator: AccountIdentity | undefined, commands: D1PreparedStatement[]) {
  if (!operator || operator.role !== 'admin' || operator.isSuperAdmin === true) return commands;
  const guard = crypto.randomUUID();
  return [db.prepare('INSERT INTO raport_write_guards(id,valid) VALUES(?,CASE WHEN EXISTS(SELECT 1 FROM raport_administrator_scopes WHERE account_key=? AND scope=?) THEN 1 ELSE 0 END)')
    .bind(guard,operator.scopeAccountKey ?? '',operator.adminScope ?? ''), ...commands,
    db.prepare('DELETE FROM raport_write_guards WHERE id=?').bind(guard)];
}
