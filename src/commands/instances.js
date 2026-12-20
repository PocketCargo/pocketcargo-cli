import { createClient } from '../lib/client.js';
import { requireAuth } from '../lib/auth.js';
import { getBaseUrl } from '../lib/command-context.js';
import { listOwnedInstances } from '../lib/instances.js';
import { printJson } from '../lib/output.js';
import { loadOriginCertificate, validateCreateDomainOptions } from '../lib/domains.js';

export function registerInstancesCommands(program) {
  const instances = program.command('instances').description('Shortcut commands for instance APIs');

  instances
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

  instances
    .command('create')
    .description('Create instance')
    .option('--vps <vpsId>', 'VPS id (group id)')
    .option('--vm <vmId>', 'Alias of --vps for compatibility')
    .option('--image-id <id>', 'Optional custom image catalog entry id')
    .option('--host-port <port>', 'Optional host port (default auto-allocation)')
    .option('--domain <fqdn>', 'Optional custom domain')
    .option('--domain-cert-mode <mode>', 'Certificate mode: auto, http01, dns01, or origin')
    .option('--origin-cert-file <path>', 'Origin certificate PEM file (for origin mode)')
    .option('--origin-key-file <path>', 'Origin certificate private key PEM file (for origin mode)')
    .option('--disk-limit-mb <mb>', 'Optional disk limit in MB (precheck hint)')
    .option('--cpu-millicores <m>', 'Optional CPU request in millicores (precheck hint)')
    .option('--memory-mb <mb>', 'Optional memory request in MB (precheck hint)')
    .requiredOption('--name <name>', 'Instance name')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);

      const vpsId = String(opts.vps || opts.vm || '').trim();
      if (!vpsId) {
        throw new Error('Provide --vps <vpsId> (or --vm <vmId>)');
      }

      let hostPort = 0;
      if (opts.hostPort !== undefined) {
        hostPort = parsePositiveInt(opts.hostPort, '--host-port');
      }
      const diskLimitMB = parsePositiveInt(opts.diskLimitMb, '--disk-limit-mb', true);
      const cpuMillicores = parsePositiveInt(opts.cpuMillicores, '--cpu-millicores', true);
      const memoryMB = parsePositiveInt(opts.memoryMb, '--memory-mb', true);
      const origin = await loadOriginCertificate(opts.originCertFile, opts.originKeyFile);
      const domainOptions = validateCreateDomainOptions({
        domain: opts.domain,
        certMode: opts.domainCertMode,
        hasOriginCert: Boolean(origin.cert)
      });

      const response = await client.send('/api/instances', {
        method: 'POST',
        body: {
          group_id: vpsId,
          name: opts.name,
          image_id: String(opts.imageId || '').trim() || undefined,
          host_port: hostPort || undefined,
          domain: domainOptions.domain || undefined,
          domain_cert_mode: domainOptions.certMode || undefined,
          domain_tls_cert: origin.cert || undefined,
          domain_tls_key: origin.key || undefined,
          disk_limit_mb: diskLimitMB || undefined,
          cpu_millicores: cpuMillicores || undefined,
          memory_mb: memoryMB || undefined
        }
      });
      printJson(response);
    });

  instances
    .command('start')
    .description('Start instance')
    .argument('<id>', 'Instance id')
    .action(async (id, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/instances/${encodeURIComponent(id)}/start`, { method: 'POST' });
      printJson(response);
    });

  instances
    .command('stop')
    .description('Stop instance')
    .argument('<id>', 'Instance id')
    .action(async (id, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/instances/${encodeURIComponent(id)}/stop`, { method: 'POST' });
      printJson(response);
    });

  instances
    .command('restart')
    .description('Restart instance')
    .argument('<id>', 'Instance id')
    .action(async (id, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/instances/${encodeURIComponent(id)}/restart`, { method: 'POST' });
      printJson(response);
    });

  instances
    .command('delete')
    .description('Delete instance')
    .argument('<id>', 'Instance id')
    .action(async (id, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/instances/${encodeURIComponent(id)}`, { method: 'DELETE' });
      printJson(response);
    });
}

function parsePositiveInt(value, label, optional = false) {
  if (optional && value === undefined) {
    return 0;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} must be a positive integer`);
  }
  return Math.floor(parsed);
}
