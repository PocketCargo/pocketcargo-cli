import fs from 'node:fs/promises';
import path from 'node:path';
import {
  validateDbBuffer,
  validateGzipBuffer,
  validateLocalFilename,
  validateNormalizedPath
} from './validation.js';

function normalizeArtifactTargetPath(kind, inputPath, filename) {
  const cleaned = String(inputPath || '').trim().replace(/^\/+/, '');
  const baseName = path.basename(filename || '');
  let out = '';

  if (kind === 'hook') {
    out = cleaned ? (cleaned.startsWith('pb_hooks/') ? cleaned : `pb_hooks/${cleaned}`) : `pb_hooks/${baseName}`;
    validateNormalizedPath('hook', out);
    return out;
  }

  if (kind === 'migration') {
    out = cleaned ? (cleaned.startsWith('pb_migrations/') ? cleaned : `pb_migrations/${cleaned}`) : `pb_migrations/${baseName}`;
    validateNormalizedPath('migration', out);
    return out;
  }

  if (kind === 'db') {
    out = cleaned ? (cleaned.startsWith('pb_data/') ? cleaned : `pb_data/${cleaned}`) : 'pb_data/data.db';
    validateNormalizedPath('db', out);
    return out;
  }

  if (kind === 'snapshot') {
    out = cleaned || 'pb_data/storage.tar.gz';
    validateNormalizedPath('snapshot', out);
    return out;
  }

  throw new Error(`Unsupported artifact kind: ${kind}`);
}

export async function uploadArtifact({ client, instanceId, kind, filePath, targetPath }) {
  const localFile = path.resolve(String(filePath || ''));
  let fileContent;
  try {
    fileContent = await fs.readFile(localFile);
  } catch (error) {
    throw new Error(`Failed to read file: ${localFile} (${error?.message || error})`);
  }

  const filename = path.basename(localFile);
  validateLocalFilename(kind, filename);
  if (kind === 'db') {
    validateDbBuffer(fileContent);
  }
  if (kind === 'snapshot') {
    validateGzipBuffer(fileContent);
  }
  const normalizedPath = normalizeArtifactTargetPath(kind, targetPath, filename);

  const form = new FormData();
  form.append('kind', kind);
  form.append('path', normalizedPath);
  form.append('file', new Blob([fileContent]), filename);

  const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/artifacts`, {
    method: 'POST',
    body: form
  });

  return {
    instance: instanceId,
    kind,
    path: normalizedPath,
    artifact: result
  };
}

export async function deleteArtifactPath({ client, instanceId, kind, targetPath }) {
  if (!String(targetPath || '').trim()) {
    throw new Error('--path is required');
  }
  const normalizedPath = normalizeArtifactTargetPath(kind, targetPath, '');
  const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/artifacts/delete`, {
    method: 'POST',
    body: {
      kind,
      path: normalizedPath
    }
  });

  return {
    instance: instanceId,
    kind,
    path: normalizedPath,
    result
  };
}
