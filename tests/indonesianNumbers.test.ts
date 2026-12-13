import test from 'node:test';
import assert from 'node:assert/strict';
import { numberToIndonesianWords, getAfektifLetter, getPredicateIndonesian, getSubjectAbbreviation } from '../src/utils/indonesianNumbers';
test('number words handle score boundaries and non-finite inputs', () => {
 for (const [n, expected] of [[0,'Nol'],[11,'Sebelas'],[19,'Sembilan Belas'],[75,'Tujuh Puluh Lima'],[100,'Seratus'],[101,'Seratus Satu'],[200,'Dua Ratus'],[1000,'Seribu'],[-5,'Minus Lima'],[-Infinity,'-Infinity']] as const) assert.equal(numberToIndonesianWords(n),expected);
});
test('grade thresholds and default KKM', () => {
 assert.deepEqual([59,60,70,80].map(getAfektifLetter),['D','C','B','A']);
 assert.equal(getPredicateIndonesian(69).status,'Belum Tuntas');
 assert.equal(getPredicateIndonesian(70).status,'Tuntas');
 assert.equal(getSubjectAbbreviation(' Matematika '),'MTK');
});
