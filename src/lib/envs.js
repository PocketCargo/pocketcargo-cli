import { validateEnvKey } from './validation.js';

const ENV_UPSERT_BATCH_SIZE = 100;

export async function listInstanceEnvs({ client, instanceId }) {
  const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/envs`, {
    method: 'GET'
  });
  return {
    instance: instanceId,
    items: result?.items || []
  };
}

export async function upsertInstanceEnv({ client, instanceId, key, value, isSecret }) {
  const envKey = validateEnvKey(key);
  const envValue = String(value ?? '');
  const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/envs/upsert`, {
    method: 'POST',
    body: {
      items: [
        {
          key: envKey,
          value: envValue,
          is_secret: !!isSecret
        }
      ]
    }
  });

  return {
    instance: instanceId,
    key: envKey,
    result
  };
}

export async function deleteInstanceEnv({ client, instanceId, key }) {
  const envKey = validateEnvKey(key);
  const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/envs/${encodeURIComponent(envKey)}`, {
    method: 'DELETE'
  });
  return {
    instance: instanceId,
    key: envKey,
    result
  };
}

export function parseEnvFileContent(content, sourceLabel = '.env file') {
  const map = new Map();
  const lines = String(content || '').split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const lineNo = i + 1;
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const match = rawLine.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) {
      throw new Error(`${sourceLabel}:${lineNo}: invalid env line`);
    }

    const key = validateEnvKey(match[1]);
    let valuePart = match[2] ?? '';
    let value = '';

    if (valuePart.startsWith('"')) {
      if (valuePart.length < 2 || !valuePart.endsWith('"')) {
        throw new Error(`${sourceLabel}:${lineNo}: unterminated double quote`);
      }
      value = valuePart.slice(1, -1)
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');
    } else if (valuePart.startsWith('\'')) {
      if (valuePart.length < 2 || !valuePart.endsWith('\'')) {
        throw new Error(`${sourceLabel}:${lineNo}: unterminated single quote`);
      }
      value = valuePart.slice(1, -1).replace(/\\'/g, '\'');
    } else {
      const commentPos = valuePart.search(/\s+#/);
      if (commentPos >= 0) {
        valuePart = valuePart.slice(0, commentPos);
      }
      value = valuePart.trim();
    }

    map.set(key, value);
  }

  return Array.from(map.entries()).map(([key, value]) => ({ key, value }));
}

export async function upsertInstanceEnvsBulk({ client, instanceId, items }) {
  const normalized = Array.isArray(items) ? items : [];
  if (normalized.length === 0) {
    throw new Error('No env items to apply');
  }

  const batches = [];
  for (let i = 0; i < normalized.length; i += ENV_UPSERT_BATCH_SIZE) {
    const chunk = normalized.slice(i, i + ENV_UPSERT_BATCH_SIZE);
    const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/envs/upsert`, {
      method: 'POST',
      body: { items: chunk }
    });
    batches.push({
      index: Math.floor(i / ENV_UPSERT_BATCH_SIZE) + 1,
      count: chunk.length,
      version_id: result?.version_id || null,
      version_no: result?.version_no ?? null
    });
  }

  return {
    instance: instanceId,
    item_count: normalized.length,
    batch_count: batches.length,
    batches
  };
}
