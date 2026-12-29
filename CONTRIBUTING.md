# Contributing to LinkForge

Thank you for contributing to **LinkForge**!

Please read the full engineering guide in [`docs/contributing.md`](docs/contributing.md) and commit rules in [`COMMIT_CONVENTION.md`](COMMIT_CONVENTION.md).

## Quick Workflow

1. Fork or branch from `main`:
   ```bash
   git checkout -b feat/my-feature
   ```
2. Install dependencies with **`pnpm` only**:
   ```bash
   pnpm install
   ```
3. Run the local quality gates before opening a PR:
   ```bash
   pnpm typecheck
   pnpm lint
   pnpm test
   pnpm build
   ```
4. Use **Colorful Conventional Commits** for your PR title and commits:
   ```text
   feat(scope): ✨ short description
   ```
5. Open a Pull Request and wait for all GitHub Actions checks (CI, Commit Convention, Version Check, CodeQL, Security, Dependency Review) to pass.

> **Version updates:** Never manually edit `CHANGELOG.md`. Release Please manages version bumps and changelogs automatically.
