# CLAUDE.md — KoInsight fork

Our maintained fork of KoInsight (upstream `Ko-Insight/KoInsight`, archived; MIT).
Node 22, Express + Knex/SQLite (`apps/server`), React + Vite (`apps/web`), shared types
(`packages/common`), KOReader plugin in Lua (`plugins/koinsight.koplugin`).

Task specs, architecture and handoff live outside this repo, in
`E:\src\home-assistant-addons\koinsight` (`ARCHITECTURE.md`, `HANDOFF.md`, `docs/tasks/`).

## Commands
The PC's default Node is too new for `better-sqlite3`: run npm through Node 22.
Run tests from an upper-case drive path (`E:\...`): from `e:\...` some files report "No test suite found".

- Install: `npx -y -p node@22 -p npm@10 npm ci`
- Test: `npx -y -p node@22 -p npm@10 npm test --workspace=server`
- Build: `npx -y -p node@22 -p npm@10 npm run build`
- Release: push a tag starting with a digit (`.github/workflows/release.yaml`). Do not use `tag-release.sh`.

## Rules
- This repository is public: no addresses, ports of a real installation, secrets or reading data.
- The server accepts only plugin version `0.3.0` (`apps/server/src/koplugin/koplugin-router.ts`).
- Small commits, English messages, the configured git user as the only author (no AI trailers).
- Never push without the user's approval.
