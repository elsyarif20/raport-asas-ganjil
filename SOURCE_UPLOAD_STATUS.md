# Source Archive Integration Status

The repository is intended to host the Raport Integrasi 2026 source.

## Source packages reviewed

- `raport-integrasi-2026-main`: main Vercel application, frontend, API routes, data schema, migrations, tests, and the separate `sites/` source tree.
- `Backend_Raport_Integrasi`: backend snapshot dated 13 December 2026, including Cloudflare Worker/D1, Vercel API, Supabase owner-vault SQL/function, and deployment notes.

## Important integration note

The backend snapshot README explicitly says it contains backend source only and is not a full frontend or production database backup. It describes a standalone API layout; its Vercel configuration must not blindly replace the combined frontend application's Vercel build/output configuration.

The main application archive contains distinct Vercel-root and `sites/` deployments. They should remain separate deployment roots. Do not merge duplicate schema/API directories over one another without reconciling the source revisions.

## Secrets and production data

Only example environment files are intended for version control. Never commit real `.env`, `.dev.vars`, private keys, session keys, API keys, passwords, cookies, production student records, or production database exports.

## Status

This note records the review findings. The original source ZIP payloads have not been committed by this file-only change.
