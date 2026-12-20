export async function listOwnedInstances(client, { perPage = 100, groupId = '' } = {}) {
  const normalizedGroupId = String(groupId || '').trim();
  const response = await client.send('/api/instances', {
    method: 'GET',
    query: {
      limit: perPage,
      group_id: normalizedGroupId
    }
  });
  const items = Array.isArray(response?.items) ? response.items : [];
  return items;
}

export async function resolveInstanceId(client, idOrName) {
  const value = String(idOrName || '').trim();
  if (value) {
    try {
      const byID = await client.send(`/api/instances/${encodeURIComponent(value)}`, { method: 'GET' });
      const resolved = String(byID?.id || '').trim();
      if (resolved) {
        return resolved;
      }
    } catch {
      // Fallback to name lookup.
    }

    const items = await listOwnedInstances(client, { perPage: 500 });
    const matched = items.filter((item) => String(item?.name || '').trim() === value);
    if (matched.length === 1) {
      const resolved = String(matched[0]?.id || '').trim();
      if (resolved) {
        return resolved;
      }
    }
    if (matched.length > 1) {
      throw new Error(`Multiple instances found with name '${value}'. Please use the instance id.`);
    }

    throw new Error(`Instance not found by id or name: ${value}`);
  }

  const items = await listOwnedInstances(client, { perPage: 100 });
  if (items.length === 0) {
    throw new Error('No instances found');
  }
  if (items.length > 1) {
    throw new Error('Multiple instances found, use --instance <idOrName>');
  }
  return String(items[0]?.id || '');
}
