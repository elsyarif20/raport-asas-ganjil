import test from 'node:test';
import assert from 'node:assert/strict';
import { filterSchedule, filterSubjects, filterTeachers, filterHomerooms } from '../src/utils/teacherDirectory';

test('schedule filters intersect and search ignores case', () => {
 const rows = [{no:1,unit:'SMA',className:'X',subjectName:'Math',teacherName:'A'}, {no:2,unit:'SMP',className:'VII',subjectName:'Math',teacherName:'B'}];
 assert.deepEqual(filterSchedule(rows,'SMA','X','A','MATH'),[rows[0]]);
 assert.deepEqual(filterSchedule(rows,'ALL','ALL','ALL',' '),rows);
 assert.deepEqual(filterSchedule(rows,'SMA','VII','ALL',''),[]);
});
test('subject filter combines class and teacher search', () => {
 const rows = [{unit:'SMA',daftarKelas:['X A'],kode:'MTK',namaMapel:'Matematika',guruPengampu:['Ali']}];
 assert.deepEqual(filterSubjects(rows,'SMA','x a','ALI'),rows);
 assert.deepEqual(filterSubjects(rows,'SMP','ALL',''),[]);
});
test('teacher and homeroom filters honor unit, gender and query', () => {
 const teachers = [{units:['SMA'],name:'Ali',subjects:[{namaMapel:'Math',kode:'M'}],classesTaught:['X']}];
 assert.deepEqual(filterTeachers(teachers,'SMA','math'),teachers);
 assert.deepEqual(filterTeachers(teachers,'SMP',''),[]);
 const homerooms = [{unit:'SMA',gender:'Putri',className:'X',waliName:'A'}];
 assert.deepEqual(filterHomerooms(homerooms,'ALL','Putri','x'),homerooms);
 assert.deepEqual(filterHomerooms(homerooms,'ALL','Putra',''),[]);
});
