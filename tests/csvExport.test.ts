import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeCsvCell, buildCsv } from '../src/utils/csvExport';

test('CSV quotes commas, quotes and line breaks', () => {
  assert.equal(encodeCsvCell('A,"B"'), '"A,""B"""');
  assert.equal(encodeCsvCell('A\nB'), '"A\nB"');
  assert.equal(buildCsv(['Name','Score'], [['A', 90]]), '"Name","Score"\r\n"A",90');
});
test('CSV neutralizes spreadsheet formulas without changing numeric scores', () => {
  for (const value of ['=1+1', '+SUM(A1)', '-1+2', '@SUM(A1)', '  =1', '\t=1']) {
    assert.equal(encodeCsvCell(value).startsWith('"\''), true);
  }
  assert.equal(encodeCsvCell(-1), '-1');
  assert.equal(encodeCsvCell(null), '');
});
