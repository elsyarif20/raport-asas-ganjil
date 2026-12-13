import test from 'node:test';
import assert from 'node:assert/strict';
import { toEasternArabicNumerals, numberToArabicWords, rankToArabicOrdinal } from '../src/utils/arabicNumbers';

test('numerals preserve punctuation and handle empty values', () => {
  assert.equal(toEasternArabicNumerals(0), '٠');
  assert.equal(toEasternArabicNumerals('2026/2027'), '٢٠٢٦/٢٠٢٧');
  assert.equal(toEasternArabicNumerals(null), '');
  assert.equal(toEasternArabicNumerals(undefined), '');
});
test('score words cover boundaries, rounding and compound scores', () => {
  assert.equal(numberToArabicWords(0), 'صفر');
  assert.equal(numberToArabicWords(12), 'اثنا عشر');
  assert.equal(numberToArabicWords(45), 'خمس و أربعون');
  assert.equal(numberToArabicWords(99.6), 'مائة');
  assert.equal(numberToArabicWords(101), '101');
});
test('rank ordinals support known ranks and numeric fallback', () => {
  assert.equal(rankToArabicOrdinal(1), 'الأول');
  assert.equal(rankToArabicOrdinal(40), 'الأربعون');
  assert.equal(rankToArabicOrdinal(41), 'المرتبة ٤١');
});

test('non-finite scores do not produce undefined words', () => {
  assert.equal(numberToArabicWords(NaN), 'NaN');
  assert.equal(numberToArabicWords(Infinity), 'Infinity');
});
