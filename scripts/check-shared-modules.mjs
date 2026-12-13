import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const paths = [
  'src/utils/csvExport.ts',
  'src/utils/teacherDirectory.ts',
  'tests/teacherDirectory.test.ts',
  'tests/indonesianNumbers.test.ts',
  'tests/arabicNumbers.test.ts',
  'src/components/TeacherDatabaseView.tsx',
  'tests/csvExport.test.ts',
  'src/utils/arabicNumbers.ts',
  'src/utils/indonesianNumbers.ts',
  'src/utils/workspaceAccess.ts',
  'src/utils/loginLink.ts'
];
let failed = false;
for (const path of paths) {
  const primary = readFileSync(fileURLToPath(new URL(path, root)));
  const sites = readFileSync(fileURLToPath(new URL('sites/' + path, root)));
  if (!primary.equals(sites)) {
    console.error('Shared module drift:', path);
    failed = true;
  }
}
if (failed) process.exitCode = 1;
else console.log('Shared module parity verified:', paths.length);
