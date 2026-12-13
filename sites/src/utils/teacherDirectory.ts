/** Pure directory selectors shared by both hosting targets. */

export function filterSchedule<T extends {no:number;unit:string;className:string;subjectName:string;teacherName:string}>(records: readonly T[], scheduleUnitFilter: string, scheduleClassFilter: string, scheduleTeacherFilter: string, searchTerm: string): T[] {
  return records.filter((rec) => {
    // Unit filter
    if (scheduleUnitFilter !== 'ALL' && rec.unit !== scheduleUnitFilter) {
      return false;
    }
    // Class filter
    if (scheduleClassFilter !== 'ALL' && rec.className !== scheduleClassFilter) {
      return false;
    }
    // Teacher filter
    if (scheduleTeacherFilter !== 'ALL' && rec.teacherName !== scheduleTeacherFilter) {
      return false;
    }
    // Search query
    if (searchTerm.trim() !== '') {
      const q = searchTerm.toLowerCase();
      const matchNo = rec.no.toString().includes(q);
      const matchClass = rec.className.toLowerCase().includes(q);
      const matchSub = rec.subjectName.toLowerCase().includes(q);
      const matchTeacher = rec.teacherName.toLowerCase().includes(q);
      const matchUnit = rec.unit.toLowerCase().includes(q);
      return matchNo || matchClass || matchSub || matchTeacher || matchUnit;
    }
    return true;
  });
}

export function filterSubjects<T extends {unit:string;daftarKelas:readonly string[];kode:string;namaMapel:string;guruPengampu:readonly string[]}>(records: readonly T[], selectedUnit: string, selectedClassFilter: string, searchTerm: string): T[] {
  return records.filter((entry) => {
    // Unit filter
    if (selectedUnit !== 'ALL' && entry.unit !== selectedUnit) {
      return false;
    }
    // Class filter
    if (
      selectedClassFilter !== 'ALL' &&
      !entry.daftarKelas.some((c) => c.toLowerCase() === selectedClassFilter.toLowerCase())
    ) {
      return false;
    }
    // Search term
    if (searchTerm.trim() !== '') {
      const q = searchTerm.toLowerCase();
      const matchCode = entry.kode.toLowerCase().includes(q);
      const matchName = entry.namaMapel.toLowerCase().includes(q);
      const matchTeacher = entry.guruPengampu.some((g) => g.toLowerCase().includes(q));
      const matchClass = entry.daftarKelas.some((c) => c.toLowerCase().includes(q));
      return matchCode || matchName || matchTeacher || matchClass;
    }
    return true;
  });
}

export function filterTeachers<T extends {units:readonly string[];name:string;subjects:readonly {namaMapel:string;kode:string}[];classesTaught:readonly string[]}>(records: readonly T[], selectedUnit: string, searchTerm: string): T[] {
  return records.filter((teacher) => {
    // Unit filter
    if (selectedUnit !== 'ALL' && !teacher.units.includes(selectedUnit)) {
      return false;
    }
    // Search term
    if (searchTerm.trim() !== '') {
      const q = searchTerm.toLowerCase();
      const matchName = teacher.name.toLowerCase().includes(q);
      const matchSub = teacher.subjects.some((s) =>
        s.namaMapel.toLowerCase().includes(q) || s.kode.toLowerCase().includes(q)
      );
      const matchClass = teacher.classesTaught.some((c) => c.toLowerCase().includes(q));
      return matchName || matchSub || matchClass;
    }
    return true;
  });
}

export function filterHomerooms<T extends {unit:string;gender:string;className:string;waliName:string;levelLabel?:string}>(records: readonly T[], selectedWaliUnit: string, selectedWaliGender: string, searchTerm: string): T[] {
  return records.filter((item) => {
    // Unit filter
    if (selectedWaliUnit !== 'ALL' && item.unit !== selectedWaliUnit) {
      return false;
    }
    // Gender filter
    if (selectedWaliGender !== 'ALL' && item.gender !== selectedWaliGender) {
      return false;
    }
    // Search term
    if (searchTerm.trim() !== '') {
      const q = searchTerm.toLowerCase();
      const matchClass = item.className.toLowerCase().includes(q);
      const matchName = item.waliName.toLowerCase().includes(q);
      const matchLevel = item.levelLabel?.toLowerCase().includes(q) || false;
      return matchClass || matchName || matchLevel;
    }
    return true;
  });
}
