# Changelog

All notable changes to `pccli` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- `vps sync-agent` command to push current backup-agent settings, including a
  rotated HMAC secret, to a running host without restarting instances.
- `THIRD_PARTY_NOTICES.md` in the npm package with the bundled runtime
  dependency (`commander`) license.

## [0.1.2] - 2026-12-20

### Added

- `instance versions image` command for staging the current, default, or
  catalog image into a draft release before the first publish.

## [0.1.1] - 2026-12-20

### Fixed

- Use Node 20 compatible test discovery in package scripts.
- Publish releases through npm trusted publishing (OIDC) with provenance.

## [0.1.0] - 2026-12-20

### Added

- Browser device-code login and on-disk token storage with owner-only permissions.
- VPS, host, and instance lifecycle commands.
- Controller-managed fresh host bootstrap, local preparation, host doctor/attach,
  retry-attach, and generated credential retrieval commands.
- Instance content upload, version publishing, rollback, backup, restore, logs,
  CORS, and environment commands.
- Instance domain and ingress TLS commands, including certificate mode selection
  and Origin Certificate upload/removal.
- Installation settings management and custom image catalog/discovery commands.

### Fixed

- `instance restore` accepts `manual` and `final_on_stop` backup sources and
  lets the server use the selected backup record's actual type.
