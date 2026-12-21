# pocketcargo-cli

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![CI](https://github.com/pocketcargo/pocketcargo-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/pocketcargo/pocketcargo-cli/actions/workflows/ci.yml)

`pccli` is the standalone HTTP CLI for self-hosted PocketCargo.

## Install

```bash
npm install -g @pocketcargo/pccli
```

Or run from a source checkout:

```bash
git clone https://github.com/pocketcargo/pocketcargo-cli
cd pocketcargo-cli
npm install
node ./src/index.js --help
```

Use `npm link` to install a global `pccli` shim from the checkout:

```bash
npm link
pccli --help
```

## Base URL

Default base URL is `http://127.0.0.1:8090`.

Override with:

- `--base-url <url>`
- or env `PCCLI_BASE_URL`

## Auth

```bash
pccli auth login
pccli auth whoami
pccli auth logout
```

Auth token is stored at:

- default: `~/.config/pocketcargo/pccli-auth.json`
- override: `PCCLI_AUTH_FILE`

## VPS and Host Commands

```bash
pccli vps list
pccli vps get <vps_id>
pccli vps create --name my-vps --access-mode ssh --ip 1.2.3.4 --ssh-user root --password-file /path/to/password
pccli vps create --name my-vps --provider digitalocean --region sgp1 --provider-size s-1vcpu-1gb
pccli vps bootstrap --name my-vps --ip 1.2.3.4 --ssh-user root --ssh-key-file ~/.ssh/id_ed25519
pccli vps bootstrap --name my-vps --ip 1.2.3.4 --ssh-user root --password-file /path/to/password
pccli vps bootstrap --name local-vps --local --ssh-user bobo --ssh-key-file ~/.ssh/id_ed25519
pccli vps credentials <vps_id>
pccli vps doctor --ip 1.2.3.4 --ssh-user pcops --ssh-key-file ~/.ssh/pcops --fingerprint SHA256:...
pccli vps attach --name my-vps --ip 1.2.3.4 --ssh-user pcops --ssh-key-file ~/.ssh/pcops --fingerprint SHA256:...
pccli vps retry-attach <vps_id>
pccli vps sync-agent <vps_id>
pccli vps delete <vps_id>
```

`vps bootstrap` prepares a fresh SSH host (or local target) with an initial
administrator credential and rotates it to generated runtime-owner credentials
by default. Use `--no-rotate-credentials` to keep the initial credentials.
Generated credentials are available from `vps credentials` when the host uses
SSH access mode.

## Instance Commands

Shortcut command group:

```bash
pccli instances create --vps <vps_id> --name my-app
pccli instances create --vps <vps_id> --name my-app --image-id <catalog_entry_id>
pccli instances create --vps <vps_id> --name my-app --disk-limit-mb 1024 --cpu-millicores 500 --memory-mb 512
pccli instances create --vps <vps_id> --name my-app --domain app.example.com --domain-cert-mode dns01
pccli instances create --vps <vps_id> --name my-app --domain app.example.com \
  --domain-cert-mode origin --origin-cert-file cert.pem --origin-key-file key.pem
pccli instances start <instance_id>
pccli instances stop <instance_id>
pccli instances delete <instance_id>
```

`instance` group (single-instance style):

```bash
pccli instance get --instance <instance_id_or_name>
pccli instance start --instance <instance_id_or_name>
pccli instance restart --instance <instance_id_or_name>
pccli instance stop --instance <instance_id_or_name>
pccli instance delete --instance <instance_id_or_name>
pccli instance backup --instance <instance_id_or_name>
pccli instance backups --instance <instance_id_or_name>
pccli instance backups list --instance <instance_id_or_name> --type daily_full --status completed
pccli instance generations --instance <instance_id_or_name>
pccli instance storage-snapshots --instance <instance_id_or_name>
pccli instance backup-mode get --instance <instance_id_or_name>
pccli instance backup-mode set --instance <instance_id_or_name> --mode streaming
pccli instance cors get --instance <instance_id_or_name>
pccli instance cors set --instance <instance_id_or_name> --origins "https://app.example.com,api.example.com"
pccli instance cors set --instance <instance_id_or_name> --clear
pccli instance domain get --instance <instance_id_or_name>
pccli instance domain set --instance <instance_id_or_name> --domain app.example.com --cert-mode auto
pccli instance domain set --instance <instance_id_or_name> --cert-mode origin \
  --origin-cert-file cert.pem --origin-key-file key.pem
pccli instance domain set --instance <instance_id_or_name> --clear-origin-cert
pccli instance domain clear --instance <instance_id_or_name>
pccli instance versions image --instance <instance_id_or_name> --use-current
pccli instance versions publish --instance <instance_id_or_name>
pccli instance logs --instance <instance_id_or_name> --tail 200
pccli instance logs --instance <instance_id_or_name> --follow --poll-interval-ms 2000
pccli instance restore --instance <instance_id_or_name> --backup <backup_id>
pccli instance restore --instance <target_instance_id_or_name> --source-instance <source_instance_id_or_name> --backup <backup_id>
pccli instance restore --instance <instance_id_or_name> --source-type streaming --generation <generation_id>
```

Compatibility note:

- `pccli instances create --vm <id>` is accepted as an alias of `--vps`.
- Domain and TLS changes apply the next time the instance starts or restarts.

## Settings Commands

Installation settings live in PocketCargo SQLite and can be managed from the
web UI or the CLI. Secret values are never returned by the API.

```bash
pccli settings list
pccli settings list --group ingress
pccli settings get ingress.base_domain
pccli settings set ingress.base_domain dev.example.com
pccli settings set dns.cloudflare_token --file /run/secrets/cf-token
printf '%s' "$TOKEN" | pccli settings set dns.cloudflare_token --stdin
pccli settings clear dns.cloudflare_token
```

## Image Catalog Commands

```bash
pccli images list
pccli images discover ghcr.io/pocketcargo/pocketbase
pccli images add --name PocketBase --version v0.40.6 --image ghcr.io/pocketcargo/pocketbase:v0.40.6
pccli images update <catalog_entry_id> --name PocketBase --version v0.40.6 --image ghcr.io/pocketcargo/pocketbase:v0.40.6
pccli images delete <catalog_entry_id>
```

Image discovery and catalog changes never update existing instances; instances
keep their saved image until an explicit release publish.

## Configuration

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `PCCLI_BASE_URL` | `http://127.0.0.1:8090` | Base URL of the PocketCargo server. Equivalent to `--base-url`. |
| `PCCLI_TOKEN` | — | Raw auth token. Takes precedence over the auth file. Use only in CI; see Security below. |
| `PCCLI_AUTH_FILE` | `~/.config/pocketcargo/pccli-auth.json` | Path to the persistent token store. |

### Auth file

`pccli auth login` writes the session token to `~/.config/pocketcargo/pccli-auth.json`.

- The file is created with permissions `0600` (owner read/write only).
- The parent directory `~/.config/pocketcargo/` is created with `0700`.
- On subsequent commands, the file is read and the token injected as a Bearer header.
- `pccli auth logout` removes the token from the file without deleting it.

To use a non-default path:

```bash
PCCLI_AUTH_FILE=/run/secrets/pccli-auth pccli auth login
```

## Security

**Token storage** — `pccli auth login` stores the token in `~/.config/pocketcargo/pccli-auth.json` with permissions `0600` (owner read/write only). The parent directory is created with `0700`.

**`PCCLI_TOKEN` env var** — setting a raw token via `PCCLI_TOKEN` is supported for CI/CD pipelines. Avoid writing it to your shell rc file (`.bashrc`, `.zshrc`) since any process running as the same user can read environment variables. In CI, use your platform's secret store (GitHub Actions secrets, etc.) and pass it only to the commands that need it.

**`PCCLI_AUTH_FILE`** — if you override the auth file path, ensure the file and its parent directory have appropriate permissions (at minimum `0600`/`0700`).

**Secrets and keys** — prefer `--file` or `--stdin` over command-line arguments for passwords, SSH keys, tokens, and private keys so values are not left in shell history.

To report a security issue, see [SECURITY.md](./SECURITY.md).

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the development setup, commit conventions, and how to run the test suite.

## License

`pccli` is licensed under the MIT License. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

## Community

- [Code of Conduct](./CODE_OF_CONDUCT.md)
- [Changelog](./CHANGELOG.md)
- [Contributing](./CONTRIBUTING.md)
- [Security Policy](./SECURITY.md)
