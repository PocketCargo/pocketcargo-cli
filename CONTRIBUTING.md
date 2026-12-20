# Contributing to pocketcargo-cli

Thanks for your interest in contributing! `pccli` is the Node.js HTTP CLI for self-hosted PocketCargo. This document describes the workflow for proposing changes.

By participating in this project, you agree to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Development setup

Requirements:
- Node 20+ (matches `engines.node` in `package.json` and the CI matrix)
- A running PocketCargo server to test against (see [PocketCargo](https://github.com/pocketcargo/pocketcargo))

```bash
git clone https://github.com/pocketcargo/pocketcargo-cli
cd pocketcargo-cli
npm install
# Point the CLI at your local PocketCargo server
export PCCLI_BASE_URL=http://127.0.0.1:8090
node ./src/index.js --help
```

For a global `pccli` shim during development:

```bash
npm link
pccli --help
# undo with `npm unlink`
```

## Workflow

1. Fork the repo and create a feature branch from `main`.
2. Make focused commits — one logical change per commit.
3. Run `npm run lint` and `npm test` before pushing.
4. Run `npm pack --dry-run` to confirm the tarball still ships only what's expected (no `*.test.js`).
5. Open a pull request describing the change and motivation.
6. Address review feedback by pushing follow-up commits (do not force-push during review unless asked).

## Commit messages

Use Conventional Commits prefixes:

- `feat(area):` new user-facing feature
- `fix(area):` bug fix
- `refactor(area):` no functional change
- `test(area):` test only
- `docs(area):` documentation only
- `chore(area):` tooling, deps, CI

The `area` is a short module name (e.g., `auth`, `instance`, `vps`, `client`).

## Testing

- Run all tests: `npm test` (uses Node's built-in `node --test`)
- Tests live next to the code as `*.test.js` files (e.g., `src/lib/auth-store.test.js`); they're excluded from the published tarball via `src/.npmignore`.
- Add tests for non-trivial changes; the CI gate runs the full test suite on Node 20 and 22.

Quick checks:

```bash
npm run lint    # node --check on the entry point
npm test        # full test suite
```

## Code style

- 2-space indent, no trailing whitespace.
- No emojis in code or commits unless explicitly requested.
- ESM only (`"type": "module"` in `package.json`); use `import`, not `require`.
- Comments only when intent is non-obvious — well-named identifiers should explain *what*; comments explain *why*.
- HTTP calls go through `src/lib/client.js`; auth state goes through `src/lib/auth-store.js`. Don't read `~/.config/pocketcargo/pccli-auth.json` directly.

## Reporting bugs

Use GitHub issues. Include:
- Steps to reproduce
- Expected vs actual behavior
- CLI version (`pccli --version`) and Node version (`node --version`)
- The PocketCargo version you're talking to, if relevant

## Security issues

Do **not** open a public issue for security problems. See [SECURITY.md](./SECURITY.md).

## License

By submitting a contribution you agree it will be licensed under the MIT License (see [LICENSE](./LICENSE)).
