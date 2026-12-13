import {test} from 'node:test';
import assert from 'node:assert/strict';
import {masterSubjectsForClasses} from '../src/services/masterDataApi';
import {configureClassSubjects,getSubjectsForClass,getDefaultSubjectsForClass} from '../src/data/curriculumSubjects';
import {INITIAL_CLASSES} from '../src/data/initialData';
import type {MasterData} from '../src/types/masterData';

test('Vercel report and export helpers use per-class names, categories and order from the shared master',()=>{
  const data:MasterData={teachers:[],subjects:[
    {kind:'subject',id:'test_one',nameId:'Global one',nameAr:'',category:'umum',kkm:70,order:1,version:1,classIds:['4a','x-a-fd'],classSettings:{'4a':{order:2,nameId:'Nama rekap satu',category:'pondok'}}},
    {kind:'subject',id:'test_two',nameId:'Global two',nameAr:'',category:'umum',kkm:70,order:2,version:1,classIds:['4a','x-a-fd'],classSettings:{'4a':{order:1,nameId:'Nama rekap dua',category:'lisan'}}},
  ]};
  const resolved=masterSubjectsForClasses(data,INITIAL_CLASSES),defaults=getDefaultSubjectsForClass('4a');
  assert.deepEqual(resolved['4a'].map(s=>s.nameId),['Nama rekap dua','Nama rekap satu']);
  assert.deepEqual(resolved['x-a-fd'].map(s=>s.nameId),['Global one','Global two']);
  try {
    configureClassSubjects(resolved);
    assert.deepEqual(getSubjectsForClass('4a'),resolved['4a']);
    assert.deepEqual(getDefaultSubjectsForClass('4a'),defaults);
  }finally{configureClassSubjects(undefined);}
});
