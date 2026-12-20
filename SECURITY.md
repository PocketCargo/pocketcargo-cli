# Security Policy

## Supported versions

The latest minor release line on npm receives security fixes. Older lines may receive critical fixes at the maintainers' discretion.

## Reporting a vulnerability

Please report security issues privately. Do **not** open public GitHub issues.

- Email: `security@pocketcargo.app`
- Or use GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability) on this repository.

Please include:
- A description of the issue and its impact
- Steps to reproduce
- Affected version(s) of `@pocketcargo/pccli`
- Suggested fix or mitigation if known

## Response timeline

- Initial acknowledgement: within 3 business days
- Triage and severity assessment: within 7 business days
- Fix release for critical issues: within 30 days where feasible

We will coordinate disclosure timing with the reporter and credit the reporter in the release notes unless anonymity is requested.

## Hardening guidance

`pccli` stores a long-lived auth token locally after `pccli auth login`. To keep it safe:

- The default auth file path is `~/.config/pocketcargo/pccli-auth.json` (or `$XDG_CONFIG_HOME/pocketcargo/pccli-auth.json`). `pccli` creates the parent directory with mode `0700` and writes the file with mode `0600`. On load it warns if it sees a permissive mode.
- Override the auth file location with `PCCLI_AUTH_FILE=/path/to/file.json` when you need an alternate profile. Keep the file owner-only readable.
- `PCCLI_TOKEN=<token>` lets you bypass the auth file (for CI/CD). **Do not** put this in your shell rc (`.bashrc`, `.zshrc`, `config.fish`) — any process running as your user can read environment variables. Instead, set it in your CI secret store and pass it only to the commands that need it.
- Tokens are issued by PocketCargo and inherit the server's TTL. To invalidate a leaked token, rotate it on the server and run `pccli auth logout` locally.

When publishing your own fork to npm, configure the `npm publish` workflow (`.github/workflows/release.yml`) to use **provenance** (`npm publish --provenance --access public`) so consumers can verify the tarball was built from the matching commit.
