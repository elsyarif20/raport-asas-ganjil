import {test} from 'node:test';
import assert from 'node:assert/strict';
import {INITIAL_CLASSES} from '../src/data/initialData';
import {getDefaultSubjectsForClass} from '../src/data/curriculumSubjects';
import {SMP_MUKIM_REKAP_CLASSES} from '../src/data/smpMukimRekap';

test('SMP Mukim report and grading defaults use the uploaded recap for all 19 classes',()=>{
  for(const id of SMP_MUKIM_REKAP_CLASSES){
    assert.ok(INITIAL_CLASSES.some(c=>c.id===id));
    const subjects=getDefaultSubjectsForClass(id);
    assert.equal(subjects.length,id[0]==='2'?25:24);
    assert.equal(subjects[0].nameId,'Tamrin Lughoh');
    assert.deepEqual(subjects.slice(-3).map(s=>s.category),['lisan','lisan','lisan']);
  }
  assert.ok(getDefaultSubjectsForClass('vii-3-fd-pi').some(s=>s.nameId==='Tahfiz'));
});

import {mergeMissingClasses} from '../src/utils/classCatalog';
test('existing devices gain the three recap classes while retaining saved class settings',()=>{
  const old=INITIAL_CLASSES.filter(c=>!['1c','1f','2g'].includes(c.id)).map(c=>({...c,...(c.id==='1b'?{waliKelasName:'Wali tersimpan'}:{})}));
  const merged=mergeMissingClasses(old,INITIAL_CLASSES);
  assert.equal(merged.find(c=>c.id==='1b')?.waliKelasName,'Wali tersimpan');
  assert.equal(merged.filter(c=>['1c','1f','2g'].includes(c.id)).length,3);
  assert.equal(new Set(merged.map(c=>c.id)).size,merged.length);
  assert.ok(merged.findIndex(c=>c.id==='1c')<merged.findIndex(c=>c.id==='1d'));
  assert.equal(old.some(c=>c.id==='1c'),false);
});
