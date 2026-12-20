const PATH_SEGMENT_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const ENV_KEY_RE = /^[A-Z][A-Z0-9_]*$/;
const RESERVED_ENV_KEYS = new Set([
  'PORT',
  'HOST_PORT',
  'CONTAINER_PORT',
  'PB_DATA_DIR',
  'PB_HOOKS_DIR',
  'PB_MIGRATIONS_DIR'
]);
const RESERVED_ENV_PREFIXES = ['POCKETCARGO_'];
const DB_MAX_FILE_SIZE_BYTES = 1024 * 1024 * 1024;
const SQLITE_HEADER = Buffer.from('SQLite format 3\0', 'binary');
const GZIP_HEADER = Buffer.from([0x1f, 0x8b]);

export function validateEnvKey(keyRaw) {
  const key = String(keyRaw || '').trim();
  if (!ENV_KEY_RE.test(key)) {
    throw new Error('Invalid env key. Expected [A-Z][A-Z0-9_]*');
  }
  if (RESERVED_ENV_KEYS.has(key)) {
    throw new Error(`Reserved env key is not allowed: ${key}`);
  }
  for (const prefix of RESERVED_ENV_PREFIXES) {
    if (key.startsWith(prefix)) {
      throw new Error(`Reserved env key prefix is not allowed: ${prefix}`);
    }
  }
  return key;
}

export function validateLocalFilename(kind, filename) {
  if (!filename || !PATH_SEGMENT_RE.test(filename)) {
    throw new Error(`Invalid local filename: ${filename || '(empty)'}`);
  }
  if (kind === 'hook' && !filename.endsWith('.pb.js')) {
    throw new Error('Hook file must end with .pb.js');
  }
  if (kind === 'migration' && !filename.endsWith('.js')) {
    throw new Error('Migration file must end with .js');
  }
  if (kind === 'db' && !filename.endsWith('.db')) {
    throw new Error('DB file must end with .db');
  }
  if (kind === 'snapshot' && !(filename.endsWith('.tar.gz') || filename.endsWith('.tgz'))) {
    throw new Error('Storage snapshot file must end with .tar.gz or .tgz');
  }
}

export function validateNormalizedPath(kind, fullPath) {
  const value = String(fullPath || '').trim();
  if (!value) {
    throw new Error('Path is required');
  }
  if (value.includes('..') || value.includes('\\') || value.includes('//') || value.startsWith('/') || value.endsWith('/')) {
    throw new Error('Invalid path');
  }

  const prefix = kind === 'hook'
    ? 'pb_hooks/'
    : kind === 'migration'
      ? 'pb_migrations/'
      : (kind === 'db' || kind === 'snapshot')
        ? 'pb_data/'
        : null;
  if (!prefix) {
    throw new Error(`Unsupported artifact kind: ${kind}`);
  }
  if (!value.startsWith(prefix)) {
    throw new Error(`Path must start with ${prefix}`);
  }

  const rel = value.slice(prefix.length);
  if (!rel) {
    throw new Error('Path must include a filename');
  }

  if (kind === 'db') {
    if (value !== 'pb_data/data.db') {
      throw new Error('DB path must be pb_data/data.db');
    }
    return;
  }

  if (kind === 'snapshot') {
    if (!(value.endsWith('.tar.gz') || value.endsWith('.tgz'))) {
      throw new Error('Snapshot path must end with .tar.gz or .tgz');
    }
    return;
  }

  const parts = rel.split('/');
  for (const part of parts) {
    if (!part || !PATH_SEGMENT_RE.test(part)) {
      throw new Error(`Invalid path segment: ${part || '(empty)'}`);
    }
  }

  const file = parts[parts.length - 1];
  if (kind === 'hook' && !file.endsWith('.pb.js')) {
    throw new Error('Hook path must end with .pb.js');
  }
  if (kind === 'migration' && !file.endsWith('.js')) {
    throw new Error('Migration path must end with .js');
  }
}

export function validateDbBuffer(fileContent) {
  if (!Buffer.isBuffer(fileContent) || fileContent.length <= 0) {
    throw new Error('Uploaded file must not be empty');
  }
  if (fileContent.length > DB_MAX_FILE_SIZE_BYTES) {
    throw new Error('Uploaded file exceeds size limit (1 GiB)');
  }
  if (fileContent.length < SQLITE_HEADER.length) {
    throw new Error('DB file is too small');
  }

  const head = fileContent.subarray(0, SQLITE_HEADER.length);
  if (!head.equals(SQLITE_HEADER)) {
    throw new Error('Invalid SQLite file header');
  }
}

export function validateGzipBuffer(fileContent) {
  if (!Buffer.isBuffer(fileContent) || fileContent.length <= 0) {
    throw new Error('Uploaded file must not be empty');
  }
  if (fileContent.length > DB_MAX_FILE_SIZE_BYTES) {
    throw new Error('Uploaded file exceeds size limit (1 GiB)');
  }
  if (fileContent.length < GZIP_HEADER.length) {
    throw new Error('Snapshot file is too small');
  }
  const head = fileContent.subarray(0, GZIP_HEADER.length);
  if (!head.equals(GZIP_HEADER)) {
    throw new Error('Invalid gzip file header (snapshot must be .tar.gz)');
  }
}
