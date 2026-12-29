# Colorful Conventional Commits

LinkForge uses **Colorful Conventional Commits** so commits are readable for humans and 100% machine-parseable by **Release Please**.

## Format

```text
<type>(<scope>): <emoji> <description>
```

> **Important:** The emoji **must** come **after** the colon (`:`), never before `<type>`.

## Allowed Types & Emoji Mapping

| Type | Emoji | Purpose | Release Bump |
| :--- | :---: | :--- | :--- |
| `feat` | ✨ | New user-facing feature | Minor (`0.x.0`) |
| `fix` | 🐛 | Bug fix | Patch (`0.0.x`) |
| `perf` | ⚡ | Performance improvement | Patch (`0.0.x`) |
| `refactor` | ♻️ | Code restructuring (no behavior change) | — |
| `docs` | 📚 | Documentation changes | — |
| `test` | 🧪 | Adding or updating tests | — |
| `build` | 🔧 | Build system, Dockerfile, or dependencies | — |
| `ci` | 🤖 | GitHub Actions / CI workflows | — |
| `style` | 🎨 | Formatting / styling only | — |
| `chore` | 🧹 | Routine maintenance | — |
| `revert` | ⏪ | Reverting a previous commit | Patch (`0.0.x`) |

## Examples

### ✅ Valid
- `feat(links): ✨ add smart short links (/s/[code])`
- `fix(auth): 🐛 handle expired passkey challenge`
- `ci(actions): 🤖 add automated security and release suite`
- `docs(readme): 📚 embed new GitHub banner`

### ❌ Invalid
- `✨ feat: emoji before type`
- `feat: missing emoji`
- `fix(auth): ✨ wrong emoji for fix`
- `updated stuff`

## Validation

Every Pull Request title is checked automatically by [`.github/workflows/commit-convention.yml`](.github/workflows/commit-convention.yml).
