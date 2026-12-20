import fs from 'node:fs/promises';
import path from 'node:path';
import { createClient } from '../lib/client.js';
import { requireAuth } from '../lib/auth.js';
import { getBaseUrl } from '../lib/command-context.js';
import { listOwnedInstances, resolveInstanceId } from '../lib/instances.js';
import { printJson } from '../lib/output.js';
import { uploadArtifact, deleteArtifactPath } from '../lib/artifacts.js';
import { validateEnvKey } from '../lib/validation.js';
import { loadOriginCertificate, normalizeDomainCertMode, normalizeDomainName } from '../lib/domains.js';
import {
  deleteInstanceEnv,
  listInstanceEnvs,
  parseEnvFileContent,
  upsertInstanceEnv,
  upsertInstanceEnvsBulk
} from '../lib/envs.js';
import {
  getInstanceVersionFiles,
  publishInstanceVersion,
  resolveTargetVersionId,
  submitInstanceVersion
} from '../lib/versions.js';

export function registerInstanceCommands(program) {
  const instance = program.command('instance').description('Single instance operations');
  const backups = instance.command('backups').description('Inspect instance backup records');
  const generations = instance.command('generations').description('Inspect instance DB generation records');
  const backupMode = instance.command('backup-mode').description('Inspect and change instance backup mode');
  const cors = instance.command('cors').description('Inspect and change instance CORS origins');
  const domain = instance.command('domain').description('Inspect and update custom domain and ingress TLS settings');
  const hooks = instance.command('hooks').description('Manage instance hook files');
  const migrations = instance.command('migrations').description('Manage instance migration files');
  const db = instance.command('db').description('Manage instance database files');
  const snapshot = instance.command('snapshot').description('Manage instance storage snapshot uploads (tarball of pb_data/storage)');
  const storageSnapshots = instance.command('storage-snapshots').description('Inspect instance storage snapshot records');
  const envs = instance.command('envs').description('Manage instance environment variables');
  const versions = instance.command('versions').description('Inspect and publish instance versions');

  instance
    .command('list')
    .description('List my instances')
    .option('--per-page <n>', 'Items per page', '100')
    .option('--vps <vpsId>', 'Filter by VPS id (group id)')
    .option('--vm <vmId>', 'Alias of --vps for compatibility')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const perPage = Number(opts.perPage);
      const groupId = String(opts.vps || opts.vm || '').trim();
      const items = await listOwnedInstances(client, {
        perPage: Number.isFinite(perPage) && perPage > 0 ? Math.floor(perPage) : 100,
        groupId
      });
      printJson(items);
    });

  instance
    .command('get')
    .description('Get one instance by id or name (or auto-resolve when only one instance exists)')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, { method: 'GET' });
      printJson(response);
    });

  instance
    .command('start')
    .description('Start one instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/start`, { method: 'POST' });
      printJson(response);
    });

  instance
    .command('stop')
    .description('Stop one instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/stop`, { method: 'POST' });
      printJson(response);
    });

  instance
    .command('restart')
    .description('Restart one instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/restart`, { method: 'POST' });
      printJson(response);
    });

  instance
    .command('delete')
    .description('Delete one instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, { method: 'DELETE' });
      printJson(response);
    });

  instance
    .command('purge')
    .description('Purge one deleted instance and remove retained backup records')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--force', 'Bypass backup_purge_after retention window')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/purge`, {
        method: 'POST',
        query: {
          force: opts.force ? '1' : ''
        }
      });
      printJson(response);
    });

  instance
    .command('backup')
    .description('Queue one manual backup for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send('/api/instance-backups', {
        method: 'POST',
        body: {
          instance_id: instanceId
        }
      });
      printJson(response);
    });

  backupMode
    .command('get')
    .description('Get current backup mode of an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, { method: 'GET' });
      printJson({
        instance_id: response?.id || instanceId,
        backup_mode: response?.backup_mode || 'daily_full',
        retention_state: response?.retention_state || '',
        status: response?.status || ''
      });
    });

  backupMode
    .command('set')
    .description('Change backup mode of an instance (instance must be stopped)')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .requiredOption('--mode <mode>', 'Target mode: daily_full or streaming')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/backup-mode`, {
        method: 'POST',
        body: {
          backup_mode: String(opts.mode || '').trim().toLowerCase()
        }
      });
      printJson(response);
    });

  cors
    .command('get')
    .description('Get CORS origins of an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, { method: 'GET' });
      const origins = Array.isArray(response?.cors_origins) ? response.cors_origins : [];
      printJson({
        instance_id: response?.id || instanceId,
        cors_origins: origins,
        uses_pocketbase_default: origins.length === 0,
        status: response?.status || ''
      });
    });

  cors
    .command('set')
    .description('Set CORS origins for an instance; use --clear to reset')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--origins <origins>', 'Comma/newline separated origins or domains')
    .option('--clear', 'Clear CORS origins and use PocketBase default')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const clear = !!opts.clear;
      const originsRaw = String(opts.origins || '');
      if (!clear && !originsRaw.trim()) {
        throw new Error('Provide --origins or use --clear');
      }
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/cors`, {
        method: 'POST',
        body: {
          cors_origins: clear ? '' : originsRaw
        }
      });
      printJson(response);
    });

  domain
    .command('get')
    .description('Show custom/default domain and TLS settings of an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, { method: 'GET' });
      printJson({
        instance_id: response?.id || instanceId,
        status: response?.status || '',
        domain: response?.domain || '',
        default_domain: response?.default_domain || '',
        domain_dns_managed: Boolean(response?.domain_dns_managed),
        domain_cert_mode: response?.domain_cert_mode || '',
        domain_cert_mode_effective: response?.domain_cert_mode_effective || '',
        domain_tls_configured: Boolean(response?.domain_tls_configured)
      });
    });

  domain
    .command('set')
    .description('Update custom domain/TLS settings (applies on next start or restart)')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--domain <fqdn>', 'Custom domain; empty string clears the custom domain')
    .option('--cert-mode <mode>', 'Certificate mode: auto, http01, dns01, or origin')
    .option('--origin-cert-file <path>', 'Origin certificate PEM file')
    .option('--origin-key-file <path>', 'Origin certificate private key PEM file')
    .option('--clear-origin-cert', 'Remove the uploaded origin certificate and private key')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const body = {};
      if (opts.domain !== undefined) {
        body.domain = normalizeDomainName(opts.domain);
      }
      if (opts.certMode !== undefined) {
        body.domain_cert_mode = normalizeDomainCertMode(opts.certMode);
      }
      if (opts.clearOriginCert) {
        if (opts.originCertFile || opts.originKeyFile) {
          throw new Error('Use either --clear-origin-cert or origin certificate files, not both');
        }
        body.domain_tls_cert = '';
        body.domain_tls_key = '';
      } else if (opts.originCertFile || opts.originKeyFile) {
        const origin = await loadOriginCertificate(opts.originCertFile, opts.originKeyFile);
        body.domain_tls_cert = origin.cert;
        body.domain_tls_key = origin.key;
      }
      if (Object.keys(body).length === 0) {
        throw new Error('Provide at least one of --domain, --cert-mode, origin certificate files, or --clear-origin-cert');
      }
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, {
        method: 'PATCH',
        body
      });
      printJson(response);
    });

  domain
    .command('clear')
    .description('Clear the custom domain and its TLS settings (managed DNS record is removed)')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}`, {
        method: 'PATCH',
        body: { domain: '' }
      });
      printJson(response);
    });

  backups
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--type <type>', 'Backup type filter, e.g. daily_full or manual')
    .option('--status <status>', 'Backup status filter, e.g. completed')
    .option('--limit <n>', 'Max backups to list', '100')
    .action(listInstanceBackupsAction);

  backups
    .command('list')
    .description('List backup records for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--type <type>', 'Backup type filter, e.g. daily_full or manual')
    .option('--status <status>', 'Backup status filter, e.g. completed')
    .option('--limit <n>', 'Max backups to list', '100')
    .action(listInstanceBackupsAction);

  generations
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--limit <n>', 'Max generations to list', '100')
    .action(listInstanceGenerationsAction);

  generations
    .command('list')
    .description('List DB generation records for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--limit <n>', 'Max generations to list', '100')
    .action(listInstanceGenerationsAction);

  storageSnapshots
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--limit <n>', 'Max storage snapshots to list', '100')
    .action(listInstanceStorageSnapshotsAction);

  storageSnapshots
    .command('list')
    .description('List storage snapshot records for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--limit <n>', 'Max storage snapshots to list', '100')
    .action(listInstanceStorageSnapshotsAction);

  instance
    .command('logs')
    .description('Fetch runtime logs of an instance container')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--tail <n>', 'Max log lines to return', '200')
    .option('--since <value>', 'Show logs since timestamp or duration (docker --since)')
    .option('--timestamps', 'Include timestamps in log lines')
    .option('--follow', 'Continuously poll and print new log lines')
    .option('--poll-interval-ms <n>', 'Poll interval in milliseconds when --follow is enabled', '2000')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const tail = Number(opts.tail);
      if (!Number.isFinite(tail) || tail <= 0) {
        throw new Error('--tail must be a positive integer');
      }
      const follow = !!opts.follow;
      const pollIntervalMs = Number(opts.pollIntervalMs);
      if (!Number.isFinite(pollIntervalMs) || pollIntervalMs <= 0) {
        throw new Error('--poll-interval-ms must be a positive integer');
      }

      if (follow) {
        await followInstanceLogs({
          client,
          instanceId,
          tail: Math.floor(tail),
          since: String(opts.since || '').trim(),
          timestamps: !!opts.timestamps,
          pollIntervalMs: Math.floor(pollIntervalMs)
        });
        return;
      }

      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/logs`, {
        method: 'GET',
        query: {
          tail: Math.floor(tail),
          since: String(opts.since || '').trim(),
          timestamps: opts.timestamps ? 'true' : ''
        }
      });
      printJson(response);
    });

  instance
    .command('restore')
    .description('Queue database restore for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name')
    .option('--source-instance <idOrName>', 'Source instance id or name; defaults to target instance')
    .option('--source-type <type>', 'Restore source type: daily_full, manual, final_on_stop, or streaming')
    .option('--backup <backupId>', 'Backup id for backup restore')
    .option('--generation <generationId>', 'Source generation id for streaming restore')
    .option('--timestamp <rfc3339>', 'Optional restore timestamp for streaming restore')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const sourceInstanceId = String(opts.sourceInstance || '').trim()
        ? await resolveInstanceId(client, opts.sourceInstance)
        : '';

      const backupId = String(opts.backup || '').trim();
      const generationId = String(opts.generation || '').trim();
      let sourceType = String(opts.sourceType || '').trim().toLowerCase();
      if (!sourceType) {
        sourceType = generationId ? 'streaming' : 'daily_full';
      }
      const backupSourceTypes = new Set(['daily_full', 'manual', 'final_on_stop']);
      if (!backupSourceTypes.has(sourceType) && sourceType !== 'streaming') {
        throw new Error('--source-type must be daily_full, manual, final_on_stop, or streaming');
      }
      if (backupSourceTypes.has(sourceType) && !backupId) {
        throw new Error(`--backup is required for ${sourceType} restore`);
      }
      if (sourceType === 'streaming' && !generationId) {
        throw new Error('--generation is required for streaming restore');
      }

      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/restore`, {
        method: 'POST',
        body: {
          source_type: sourceType,
          source_instance_id: sourceInstanceId,
          backup_id: backupId,
          source_generation_id: generationId,
          restore_timestamp: String(opts.timestamp || '').trim()
        }
      });
      printJson(response);
    });

  hooks
    .command('upload')
    .description('Upload a hook file to an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('-f, --file <path>', 'Local file path')
    .option('--path <targetPath>', 'Target path under hooks dir, prefix auto-applied (pb_hooks/)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await uploadArtifact({
        client,
        instanceId,
        kind: 'hook',
        filePath: opts.file,
        targetPath: opts.path
      });
      printJson({ ok: true, ...out });
    });

  hooks
    .command('delete')
    .description('Delete a hook path from the current draft version')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('--path <targetPath>', 'Hook path under hooks dir, prefix auto-applied (pb_hooks/)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await deleteArtifactPath({
        client,
        instanceId,
        kind: 'hook',
        targetPath: opts.path
      });
      printJson({ ok: true, ...out });
    });

  migrations
    .command('upload')
    .description('Upload a migration file to an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('-f, --file <path>', 'Local file path')
    .option('--path <targetPath>', 'Target path under migrations dir, prefix auto-applied (pb_migrations/)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await uploadArtifact({
        client,
        instanceId,
        kind: 'migration',
        filePath: opts.file,
        targetPath: opts.path
      });
      printJson({ ok: true, ...out });
    });

  migrations
    .command('delete')
    .description('Delete a migration path from the current draft version')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('--path <targetPath>', 'Migration path under migrations dir, prefix auto-applied (pb_migrations/)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await deleteArtifactPath({
        client,
        instanceId,
        kind: 'migration',
        targetPath: opts.path
      });
      printJson({ ok: true, ...out });
    });

  db
    .command('upload')
    .description('Upload the primary sqlite DB file to an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('-f, --file <path>', 'Local .db file path')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await uploadArtifact({
        client,
        instanceId,
        kind: 'db',
        filePath: opts.file,
        targetPath: 'pb_data/data.db'
      });
      printJson({ ok: true, ...out });
    });

  snapshot
    .command('upload')
    .description('Upload a storage tarball (gzipped tar of pb_data/storage) as a new draft storage snapshot')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('-f, --file <path>', 'Local .tar.gz file path (contents will be extracted under pb_data/storage on publish)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await uploadArtifact({
        client,
        instanceId,
        kind: 'snapshot',
        filePath: opts.file,
        targetPath: 'pb_data/storage.tar.gz'
      });
      printJson({ ok: true, ...out });
    });

  envs
    .command('list')
    .description('List env vars for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await listInstanceEnvs({ client, instanceId });
      printJson({ ok: true, ...out });
    });

  envs
    .command('set')
    .description('Set (create/update) one env var for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('--key <key>', 'Env key, e.g. APP_NAME')
    .requiredOption('--value <value>', 'Env value')
    .option('--secret', 'Mark value as secret (masked in list API)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await upsertInstanceEnv({
        client,
        instanceId,
        key: opts.key,
        value: opts.value,
        isSecret: !!opts.secret
      });
      printJson({ ok: true, ...out });
    });

  envs
    .command('delete')
    .description('Delete one env var from an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('--key <key>', 'Env key to delete')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await deleteInstanceEnv({
        client,
        instanceId,
        key: opts.key
      });
      printJson({ ok: true, ...out });
    });

  envs
    .command('apply')
    .description('Apply env vars from a local .env file (batch upsert)')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('-f, --file <path>', 'Local .env file path')
    .option('--secret-all', 'Mark all imported env vars as secret')
    .option('--secret-keys <keys>', 'Comma-separated secret keys, e.g. API_KEY,SMTP_PASSWORD')
    .option('--dry-run', 'Parse and validate only, do not call API')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);

      const localFile = path.resolve(String(opts.file || ''));
      const content = await fs.readFile(localFile, 'utf8');
      const parsed = parseEnvFileContent(content, localFile);
      if (parsed.length === 0) {
        throw new Error('No valid env entries found in file');
      }

      const secretSet = new Set(
        String(opts.secretKeys || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((k) => validateEnvKey(k))
      );
      const items = parsed.map((entry) => ({
        key: entry.key,
        value: String(entry.value ?? ''),
        is_secret: !!opts.secretAll || secretSet.has(entry.key)
      }));

      if (opts.dryRun) {
        printJson({
          ok: true,
          dry_run: true,
          instance: instanceId,
          item_count: items.length,
          items
        });
        return;
      }

      const out = await upsertInstanceEnvsBulk({
        client,
        instanceId,
        items
      });
      printJson({ ok: true, ...out });
    });

  versions
    .command('list')
    .description('Show current and draft version summary for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await getInstanceVersionFiles({ client, instanceId });

      function summarize(v) {
        if (!v) {
          return null;
        }
        return {
          id: v.id,
          version_no: v.version_no,
          status: v.status,
          file_count: Array.isArray(v.files) ? v.files.length : 0
        };
      }

      printJson({
        ok: true,
        instance: instanceId,
        current_db_generation: out.current_db_generation,
        current_version: summarize(out.current_version),
        draft_version: summarize(out.draft_version)
      });
    });

  versions
    .command('files')
    .description('Show current and draft version file lists for an instance')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const out = await getInstanceVersionFiles({ client, instanceId });
      printJson({ ok: true, ...out });
    });

  versions
    .command('image')
    .description('Stage the instance image into the current draft version')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .option('--image-id <id>', 'Custom image catalog entry id')
    .option('--default-image', 'Stage the installation default image')
    .option('--use-current', 'Stage the current instance image settings')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const choices = [Boolean(opts.useCurrent), Boolean(opts.defaultImage), opts.imageId !== undefined].filter(Boolean).length;
      if (choices !== 1) {
        throw new Error('Provide exactly one of --use-current, --default-image, or --image-id <id>');
      }
      const body = opts.useCurrent
        ? { use_current: true }
        : { image_id: opts.defaultImage ? '' : String(opts.imageId || '').trim() };
      const out = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/versions/draft/image`, {
        method: 'PUT',
        body
      });
      printJson({ ok: true, action: 'image', ...out });
    });

  versions
    .command('submit')
    .description('Submit a draft version (validate/sync only; no deploy)')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .option('-v, --version <versionId>', 'Version id; defaults to latest draft version')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const versionFiles = await getInstanceVersionFiles({ client, instanceId });
      const versionId = resolveTargetVersionId(versionFiles, opts.version);
      const out = await submitInstanceVersion({ client, instanceId, versionId });
      printJson({
        ok: true,
        action: 'submit',
        ...out
      });
    });

  versions
    .command('publish')
    .description('Publish a draft version')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .option('-v, --version <versionId>', 'Version id; defaults to latest draft version')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const versionFiles = await getInstanceVersionFiles({ client, instanceId });
      const versionId = resolveTargetVersionId(versionFiles, opts.version);
      const out = await publishInstanceVersion({ client, instanceId, versionId });
      printJson({
        ok: true,
        action: 'publish',
        ...out
      });
    });

  versions
    .command('reset-draft')
    .description('Discard the current draft and recreate it (inheriting from the active version by default)')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .option('--from-scratch', 'Create an empty draft instead of inheriting from the active version')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);
      const query = opts.fromScratch ? { from_scratch: '1' } : {};
      const out = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/versions/draft/reset`, {
        method: 'POST',
        query
      });
      printJson({
        ok: true,
        action: 'reset-draft',
        instance: instanceId,
        ...out
      });
    });

  instance
    .command('rollback')
    .description('Roll back to a previously published version, restoring its paired generation and storage snapshot')
    .option('-i, --instance <idOrName>', 'Instance id or name, optional if exactly one instance exists')
    .requiredOption('--to-version <versionNo>', 'Target version_no (the integer from `instance versions list`)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const instanceId = await resolveInstanceId(client, opts.instance);

      const targetNo = Number(opts.toVersion);
      if (!Number.isFinite(targetNo) || targetNo <= 0) {
        throw new Error('--to-version must be a positive integer');
      }

      const versionFiles = await getInstanceVersionFiles({ client, instanceId });
      const current = versionFiles?.current_version;
      if (current && Number(current.version_no) === targetNo) {
        throw new Error(`version_no ${targetNo} is already the active version`);
      }

      // Look up the target version_id by version_no via the user-scoped
      // /versions endpoint (the raw PB collection requires superuser auth).
      const list = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/versions`, {
        method: 'GET'
      });
      const target = (list?.items || []).find((v) => Number(v?.version_no) === targetNo);
      if (!target?.id) {
        throw new Error(`no version with version_no=${targetNo} found for this instance`);
      }
      const targetId = target.id;

      const out = await client.send(
        `/api/instances/${encodeURIComponent(instanceId)}/versions/${encodeURIComponent(targetId)}/rollback`,
        { method: 'POST' }
      );
      printJson({
        ok: true,
        action: 'rollback',
        instance: instanceId,
        ...out
      });
    });
}

async function listInstanceBackupsAction(opts, cmd) {
  const client = createClient(getBaseUrl(cmd));
  requireAuth(client);
  const instanceId = await resolveInstanceId(client, opts.instance);
  const limit = Number(opts.limit);
  const response = await client.send('/api/instance-backups', {
    method: 'GET',
    query: {
      instance_id: instanceId,
      type: String(opts.type || '').trim(),
      status: String(opts.status || '').trim(),
      limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 100
    }
  });
  printJson(response);
}

async function listInstanceGenerationsAction(opts, cmd) {
  const client = createClient(getBaseUrl(cmd));
  requireAuth(client);
  const instanceId = await resolveInstanceId(client, opts.instance);
  const limit = Number(opts.limit);
  const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/db-generations`, {
    method: 'GET',
    query: {
      limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 100
    }
  });
  printJson(response);
}

async function listInstanceStorageSnapshotsAction(opts, cmd) {
  const client = createClient(getBaseUrl(cmd));
  requireAuth(client);
  const instanceId = await resolveInstanceId(client, opts.instance);
  const limit = Number(opts.limit);
  const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/storage-snapshots`, {
    method: 'GET',
    query: {
      limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 100
    }
  });
  printJson(response);
}

async function followInstanceLogs({ client, instanceId, tail, since, timestamps, pollIntervalMs }) {
  let sinceCursor = String(since || '').trim();
  let stopped = false;
  const recentLines = [];
  const recentSet = new Set();
  const recentLimit = 1000;

  const onSigInt = () => {
    stopped = true;
  };
  process.on('SIGINT', onSigInt);

  try {
    while (!stopped) {
      const response = await client.send(`/api/instances/${encodeURIComponent(instanceId)}/logs`, {
        method: 'GET',
        query: {
          tail,
          since: sinceCursor,
          timestamps: timestamps ? 'true' : ''
        }
      });

      const raw = String(response?.logs || '');
      const lines = raw.split(/\r?\n/).filter((line) => line !== '');
      for (const line of lines) {
        if (!rememberRecentLine(recentLines, recentSet, recentLimit, line)) {
          continue;
        }
        process.stdout.write(`${line}\n`);
        const ts = extractDockerTimestamp(line);
        if (ts) {
          sinceCursor = ts;
        }
      }

      if (stopped) {
        break;
      }
      await sleep(pollIntervalMs);
    }
  } finally {
    process.off('SIGINT', onSigInt);
  }
}

function rememberRecentLine(order, set, limit, line) {
  if (set.has(line)) {
    return false;
  }
  order.push(line);
  set.add(line);
  while (order.length > limit) {
    const oldest = order.shift();
    if (oldest !== undefined) {
      set.delete(oldest);
    }
  }
  return true;
}

function extractDockerTimestamp(line) {
  const matched = String(line || '').match(/^([0-9]{4}-[0-9]{2}-[0-9]{2}T[^ ]+)\s/);
  return matched?.[1] ? matched[1] : '';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}
