# Contributing

Use Node 24 and npm ci. Create a feature branch, add regression tests for changed behavior, run npm run typecheck, npm test and npm run build. For Sites changes also run npm ci, npm run typecheck, npm test and npm run build inside sites/. Never use production student data in fixtures. Keep platform-specific authentication separate. Submit a PR describing behavior, tests and rollback. Do not merge failing checks.
