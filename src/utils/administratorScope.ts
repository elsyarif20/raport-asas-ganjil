import type { AdministratorScope, ClassItem, JenjangUnit } from '../types.js';
import { getJenjangForClass } from './authHelpers.js';

export const ADMINISTRATOR_SCOPES = [
  { id: 'mukim', label: 'Administrator 1 · Mukim (SMP, SMA, TMMIA)', units: ['SMP', 'SMA', 'TMMIA'] },
  { id: 'fullday_smp', label: 'Administrator 2 · Full Day SMP', units: ['SMP'] },
  { id: 'fullday_sma', label: 'Administrator 3 · Full Day SMA', units: ['SMA'] },
] as const;
export function validAdministratorScope(value: unknown): value is AdministratorScope {
  return ADMINISTRATOR_SCOPES.some(scope => scope.id === value);
}
export function administratorScopeLabel(scope: unknown): string {
  return ADMINISTRATOR_SCOPES.find(item => item.id === scope)?.label ?? 'Administrator · Cakupan belum ditetapkan';
}
export function administratorUnits(scope: unknown): JenjangUnit[] {
  return [...(ADMINISTRATOR_SCOPES.find(item => item.id === scope)?.units ?? [])];
}
export function classInAdministratorScope(scope: unknown, item: ClassItem | undefined): boolean {
  if (!item || item.id === 'all') return false;
  if (scope === 'mukim') return (item.schoolType ?? 'mukim') === 'mukim';
  return item.schoolType === 'fullday' && ((scope === 'fullday_smp' && getJenjangForClass(item) === 'SMP') ||
    (scope === 'fullday_sma' && getJenjangForClass(item) === 'SMA'));
}
