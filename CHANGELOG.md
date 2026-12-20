# Changelog

All notable changes to `pccli` are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

No public release has been published yet.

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
