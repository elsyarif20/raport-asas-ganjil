import { INITIAL_CLASSES } from '../src/data/initialData.js';
import { getSubjectsForClass } from '../src/data/curriculumSubjects.js';
import { findTeachersForSubjectAndClass, normalizeTeacherName } from '../src/data/teacherSubjectsDatabase.js';
import { DAFTAR_WALI_KELAS } from '../src/data/waliKelasDatabase.js';
import { getJenjangForClass } from '../src/utils/authHelpers.js';
import { administratorUnits, classInAdministratorScope } from '../src/utils/administratorScope.js';
import type { AdministratorScope, AuthUser, JenjangUnit, UserRole } from '../src/types.js';

export interface AccountIdentity {
  name: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  adminScope?: AdministratorScope;
  staffScope?: AdministratorScope;
  scopeAccountKey?: string;
}

const units: JenjangUnit[] = ['SMP', 'SMA', 'TMMIA'];
const classList = INITIAL_CLASSES.filter((item) => item.id !== 'all');
export const classes = new Map(classList.map((item) => [item.id, item]));
let assignments: Map<string, Map<string, Set<string>>> | undefined;

function getAssignments() {
  if (assignments) return assignments;
  assignments = new Map();
  for (const item of classList) {
    const subjects = new Map<string, Set<string>>();
    for (const subject of getSubjectsForClass(item.id)) {
      const names = findTeachersForSubjectAndClass(subject.nameId, item.id);
      subjects.set(subject.id, new Set(names.map(normalizeTeacherName).filter(Boolean)));
    }
    assignments.set(item.id, subjects);
  }
  return assignments;
}

export function permissions({ name, role, isSuperAdmin, adminScope, staffScope }: AccountIdentity) {
  const superAdmin = role === 'admin' && isSuperAdmin === true;
  const administratorClasses = classList.filter(item => superAdmin || classInAdministratorScope(adminScope, item)).map(item => item.id);
  const adminCanRead = (id:string) => role === 'admin' && administratorClasses.includes(id);
  const normalized = normalizeTeacherName(name);
  const homerooms = role === 'wali_kelas' ? DAFTAR_WALI_KELAS.filter((entry) =>
    normalized && normalizeTeacherName(entry.waliName) === normalized &&
    Boolean(entry.classId && classes.has(entry.classId) && (!staffScope || classInAdministratorScope(staffScope,classes.get(entry.classId))))
  ) : [];
  const homeroomClassIds = [...new Set(homerooms.map(entry => entry.classId!))];
  const assignedClassIdsByUnit: Record<JenjangUnit, string[]> = { SMP: [], SMA: [], TMMIA: [] };
  const subjectIdsByClass = new Map<string, Set<string>>();
  if (role !== 'admin' && normalized) {
    for (const [classId, subjects] of getAssignments()) {
      if(staffScope&&!classInAdministratorScope(staffScope,classes.get(classId)))continue;
      const subjectIds = new Set([...subjects].filter(([, names]) => names.has(normalized)).map(([id]) => id));
      if (subjectIds.size || homeroomClassIds.includes(classId)) {
        subjectIdsByClass.set(classId, subjectIds);
        assignedClassIdsByUnit[getJenjangForClass(classes.get(classId))].push(classId);
        assignedClassIdsByUnit.TMMIA.push(classId);
      }
    }
  }
  const editableSubjectsByClass = Object.fromEntries([...subjectIdsByClass].map(([classId, subjects]) => [
    classId, homeroomClassIds.includes(classId) ? [...(getAssignments().get(classId)?.keys() || [])] : [...subjects],
  ]));
  const user: AuthUser = {
    name, role, isSuperAdmin:superAdmin, ...(role!=='admin'&&staffScope?{staffScope}:{}), ...(role==='admin'&&adminScope?{adminScope}:{}), assignedClassIdsByUnit, editableSubjectsByClass,
    availableUnits: role === 'admin' ? (superAdmin ? units : administratorUnits(adminScope)) : units.filter((unit) => assignedClassIdsByUnit[unit].length),
    assignedClassIds: role === 'admin' ? administratorClasses : [...subjectIdsByClass.keys()],
    homeroomClassIds,
    homeroomClassId: homerooms[0]?.classId,
    homeroomClassName: homerooms[0]?.className,
  };
  return {
    user,
    canRead: (classId: string) => adminCanRead(classId) || subjectIdsByClass.has(classId),
    canReadFull: (classId: string) => adminCanRead(classId) || homeroomClassIds.includes(classId),
    canScore: (classId: string, subjectId: string) =>
      adminCanRead(classId) || Boolean(editableSubjectsByClass[classId]?.includes(subjectId)),
  };
}
