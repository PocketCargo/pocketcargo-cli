export async function getInstanceVersionFiles({ client, instanceId }) {
  const result = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/version-files`, {
    method: 'GET'
  });

  return {
    instance: instanceId,
    current_db_generation: result?.current_db_generation || null,
    current_version: result?.current_version || null,
    draft_version: result?.draft_version || null
  };
}

export function resolveTargetVersionId(versionFiles, requestedVersionId) {
  const explicit = String(requestedVersionId || '').trim();
  if (explicit) {
    return explicit;
  }
  const draft = versionFiles?.draft_version;
  if (!draft?.id) {
    throw new Error('No draft version found. Upload hooks/migrations or set env vars first.');
  }
  return draft.id;
}

export async function submitInstanceVersion({ client, instanceId, versionId }) {
  const result = await client.send(
    `/api/instances/${encodeURIComponent(instanceId)}/versions/${encodeURIComponent(versionId)}/submit`,
    { method: 'POST' }
  );

  return {
    instance: instanceId,
    version_id: versionId,
    result
  };
}

export async function publishInstanceVersion({ client, instanceId, versionId }) {
  const result = await client.send(
    `/api/instances/${encodeURIComponent(instanceId)}/versions/${encodeURIComponent(versionId)}/publish`,
    { method: 'POST' }
  );

  return {
    instance: instanceId,
    version_id: versionId,
    result
  };
}
