# @pochimail/ci

## Why this package exists
Repository checks that the standard tools do not cover, run by `pnpm check` and CI.

## Owns
- `assert-gates`: fails a gate that runs zero tasks.
- `check-quality` + `quality-rules`: file length, design-scale and breakpoint discipline, color literals, boolean props in markup, deep relative imports, to-do markers without an issue number, provider names outside adapters, and package READMEs, with a baseline that `--update-baseline` only lowers (`quality-baseline.json`).
- `coverage-floors.json`: per-package lines and branches floors for the one repo-wide run (`pnpm coverage`, in `pnpm check`; adapters are tested from `@pochimail/testing`). To raise one: floor the value in `coverage/index.html`, minus one. Floors only go up; a new package needs one.

## May import
`node:*` only.

## Must not contain
- Product code or anything imported by apps or packages.
