# MIG Finance — CLAUDE.md

## Security rules — NEVER violate
- Production 1C must not be accessed by AI
- Tests and scanners must never use the owner's real email
- The service_role key NEVER goes in the frontend or the repo
- The client portal must NEVER expose internal grades or comments
- The sanctions block is not overridable
- Keep Apply migration approval until backups exist

## Architecture
- Supabase project: see `.env.local` (not committed)
- All DB changes via migration files in `supabase/migrations/`
- Append-only postings: never DELETE or UPDATE journal_lines
- Corrections via storno (reverse entry), not deletion: `storno_entry(entry_id, reason)`
- Idempotent event API: check `source_events.external_id` before inserting
- Demo data: all Phase 1 entries must have `is_demo = true`

## i18n
- All UI strings via react-i18next
- Three locales: en, ru, uz
- Key format: `section.component.key`

## UI conventions
- ERP-style shell: top menu bar with sections, a dashboard, list views and record forms
- Every list uses `ControlPanel` (breadcrumbs, search facets, Filters, Group By, pager) and `DataList` from `src/components/ui/`
- Rows open a record form (`Sheet`, `StatusBar`, `FieldGroup`, `Notebook`); screens live in `src/views/`
- Search, filters and paging run on the server; Group By folds the rows of the current page

## Testing
- Unit tests in `src/__tests__/`
- Contract tests for posting rules in `src/__tests__/posting_rules/`
- Run: `npm test`
- DB pipeline check against a throwaway local Postgres: `scripts/verify_db.sh`
- CI runs lint, tests, build and the DB check on every pull request
