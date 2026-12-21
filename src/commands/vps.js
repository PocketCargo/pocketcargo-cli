import { createClient } from '../lib/client.js';
import { requireAuth } from '../lib/auth.js';
import { getBaseUrl } from '../lib/command-context.js';
import { printJson } from '../lib/output.js';
import { readTextFile } from '../lib/input.js';

function parsePort(raw, fallback = 22) {
  if (raw === undefined || raw === null || raw === '') {
    return fallback;
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SSH port must be an integer between 1 and 65535');
  }
  return port;
}

function normalizeFingerprint(raw) {
  const value = String(raw ?? '').trim();
  if (value && !value.startsWith('SHA256:')) {
    throw new Error('SSH host key fingerprint must start with SHA256:');
  }
  return value;
}

async function resolveSSHKey(opts) {
  const inline = opts.sshKey !== undefined ? String(opts.sshKey) : '';
  const file = String(opts.sshKeyFile ?? '').trim();
  if (inline.trim() && file) {
    throw new Error('Use either --ssh-key or --ssh-key-file, not both');
  }
  if (file) {
    return (await readTextFile(file, 'SSH key')).trim();
  }
  return inline.trim();
}

async function resolvePassword(opts) {
  const inline = opts.password !== undefined ? String(opts.password) : '';
  const file = String(opts.passwordFile ?? '').trim();
  if (inline !== '' && file) {
    throw new Error('Use either --password or --password-file, not both');
  }
  if (file) {
    return (await readTextFile(file, 'password')).replace(/\r?\n$/, '');
  }
  return inline;
}

async function buildAttachRequest(opts, { requireName = false, requireFingerprint = false } = {}) {
  const name = String(opts.name ?? '').trim();
  if (requireName && !name) {
    throw new Error('--name is required');
  }
  const mode = String(opts.accessMode ?? 'ssh').trim().toLowerCase();
  if (mode !== 'local' && mode !== 'ssh') {
    throw new Error('--access-mode must be local or ssh');
  }
  const toolsImage = String(opts.toolsImage ?? '').trim();
  const payload = {
    name,
    access_mode: mode,
    tools_image: toolsImage
  };

  if (mode === 'local') {
    if (opts.sshUser || opts.sshKey || opts.sshKeyFile || opts.fingerprint || opts.sshPort !== undefined) {
      throw new Error('local mode does not accept SSH user, key, port, or fingerprint options');
    }
    payload.ip = String(opts.ip ?? '127.0.0.1').trim() || '127.0.0.1';
    return payload;
  }

  const ip = String(opts.ip ?? '').trim();
  if (!ip) {
    throw new Error('--ip is required for ssh access mode');
  }
  const sshUser = String(opts.sshUser ?? '').trim();
  if (!sshUser) {
    throw new Error('--ssh-user is required for ssh access mode');
  }
  const sshKey = await resolveSSHKey(opts);
  if (!sshKey) {
    throw new Error('Provide --ssh-key or --ssh-key-file');
  }
  const fingerprint = normalizeFingerprint(opts.fingerprint);
  if (requireFingerprint && !fingerprint) {
    throw new Error('--fingerprint is required for ssh attach');
  }
  payload.ip = ip;
  payload.ssh_user = sshUser;
  payload.ssh_port = parsePort(opts.sshPort, 22);
  payload.ssh_key = sshKey;
  payload.ssh_host_key_fingerprint = fingerprint;
  return payload;
}

async function buildBootstrapRequest(opts) {
  const name = String(opts.name ?? '').trim();
  if (!name) {
    throw new Error('--name is required');
  }
  const local = Boolean(opts.local);
  const ip = local ? '' : String(opts.ip ?? '').trim();
  if (!local && !ip) {
    throw new Error('--ip is required unless --local is set');
  }
  const sshUser = String(opts.sshUser ?? '').trim();
  if (!sshUser) {
    throw new Error('--ssh-user is required');
  }
  const sshKey = await resolveSSHKey(opts);
  const password = await resolvePassword(opts);
  if ((sshKey === '') === (password === '')) {
    throw new Error('Provide either --ssh-key/--ssh-key-file or --password/--password-file');
  }
  return {
    name,
    ip,
    ssh_user: sshUser,
    ssh_port: parsePort(opts.sshPort, 22),
    ssh_key: sshKey,
    password,
    ssh_host_key_fingerprint: normalizeFingerprint(opts.fingerprint),
    rotate_credentials: opts.rotateCredentials !== false,
    local
  };
}

export function registerVpsCommands(program) {
  const vps = program.command('vps').description('VPS and host runtime commands');

  vps
    .command('list')
    .description('List my VPS')
    .option('--limit <n>', 'Max items to return', '100')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const limit = Number(opts.limit);
      const response = await client.send('/api/vps', {
        method: 'GET',
        query: {
          limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 100
        }
      });
      printJson(response?.items || []);
    });

  vps
    .command('get')
    .description('Get one VPS')
    .argument('<vpsId>', 'VPS id')
    .action(async (vpsId, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/vps/${encodeURIComponent(vpsId)}`, {
        method: 'GET'
      });
      printJson(response);
    });

  vps
    .command('create')
    .description('Create one legacy SSH/local VPS or provider-provisioned VPS')
    .requiredOption('--name <name>', 'VPS name')
    .option('--access-mode <mode>', 'local|ssh', 'ssh')
    .option('--provider <provider>', 'Provider key (optional)')
    .option('--region <region>', 'Provider region (optional)')
    .option('--provider-size <size>', 'Provider machine size (optional)')
    .option('--ip <ip>', 'SSH host IP')
    .option('--ssh-user <user>', 'SSH username', 'root')
    .option('--ssh-port <port>', 'SSH port', '22')
    .option('--ssh-key <privateKey>', 'SSH private key')
    .option('--ssh-key-file <path>', 'Read SSH private key from a local file')
    .option('--password <password>', 'Temporary SSH password')
    .option('--password-file <path>', 'Read temporary SSH password from a local file')
    .option('--configure-ssh', 'Harden SSH on the host (disable password login, restrict root access)')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const sshKey = await resolveSSHKey(opts);
      const password = await resolvePassword(opts);
      const response = await client.send('/api/vps', {
        method: 'POST',
        body: {
          name: opts.name,
          access_mode: opts.accessMode,
          provider: opts.provider || '',
          region: opts.region || '',
          provider_size: opts.providerSize || '',
          ip: opts.ip || '',
          ssh_user: opts.sshUser || '',
          ssh_port: parsePort(opts.sshPort, 22),
          ssh_key: sshKey,
          password,
          configure_ssh: Boolean(opts.configureSsh)
        }
      });
      printJson(response);
    });

  vps
    .command('bootstrap')
    .description('Prepare a fresh SSH host (or local target) as a rootless runtime and attach it')
    .requiredOption('--name <name>', 'VPS name')
    .option('--ip <ip>', 'Initial administrator SSH IP address')
    .option('--local', 'Prepare the local machine through its SSH/administrator account')
    .requiredOption('--ssh-user <user>', 'Initial administrator SSH user, e.g. root or ubuntu')
    .option('--ssh-port <port>', 'Initial administrator SSH port', '22')
    .option('--ssh-key <privateKey>', 'Initial administrator SSH private key')
    .option('--ssh-key-file <path>', 'Read initial administrator SSH private key from a local file')
    .option('--password <password>', 'Initial administrator SSH password')
    .option('--password-file <path>', 'Read initial administrator SSH password from a local file')
    .option('--fingerprint <sha256>', 'Expected SSH host key fingerprint (SHA256:...)')
    .option('--no-rotate-credentials', 'Keep initial credentials instead of rotating to generated runtime-owner credentials')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const body = await buildBootstrapRequest(opts);
      const response = await client.send('/api/vps/bootstrap', { method: 'POST', body });
      printJson(response);
    });

  vps
    .command('credentials')
    .description('Show generated SSH public/private key and recovery password for an SSH VPS')
    .argument('<vpsId>', 'VPS id')
    .action(async (vpsId, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/vps/${encodeURIComponent(vpsId)}/credentials`, {
        method: 'GET'
      });
      printJson(response);
    });

  vps
    .command('doctor')
    .description('Probe an already prepared rootless host (read-only)')
    .option('--name <name>', 'Host name (optional for doctor)')
    .option('--access-mode <mode>', 'local|ssh', 'ssh')
    .option('--ip <ip>', 'Accessible IP address (local mode defaults to 127.0.0.1)')
    .option('--ssh-user <user>', 'Ordinary runtime-owner SSH user')
    .option('--ssh-port <port>', 'SSH port (default: 22)')
    .option('--ssh-key <privateKey>', 'Runtime-owner SSH private key')
    .option('--ssh-key-file <path>', 'Read runtime-owner SSH private key from a local file')
    .option('--fingerprint <sha256>', 'Expected SSH host key fingerprint (SHA256:...)')
    .option('--tools-image <image>', 'Optional runtime tools image override')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const body = await buildAttachRequest(opts, { requireName: false, requireFingerprint: false });
      const response = await client.send('/api/vps/attach/doctor', { method: 'POST', body });
      printJson(response);
    });

  vps
    .command('attach')
    .description('Attach an already prepared rootless host')
    .requiredOption('--name <name>', 'Host name')
    .option('--access-mode <mode>', 'local|ssh', 'ssh')
    .option('--ip <ip>', 'Accessible IP address (local mode defaults to 127.0.0.1)')
    .option('--ssh-user <user>', 'Ordinary runtime-owner SSH user')
    .option('--ssh-port <port>', 'SSH port (default: 22)')
    .option('--ssh-key <privateKey>', 'Runtime-owner SSH private key')
    .option('--ssh-key-file <path>', 'Read runtime-owner SSH private key from a local file')
    .option('--fingerprint <sha256>', 'Verified SSH host key fingerprint (SHA256:...)')
    .option('--tools-image <image>', 'Optional runtime tools image override')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const body = await buildAttachRequest(opts, { requireName: true, requireFingerprint: true });
      const response = await client.send('/api/vps/attach', { method: 'POST', body });
      printJson(response);
    });

  vps
    .command('retry-attach')
    .description('Retry rootless attachment for a failed/unfinished host')
    .argument('<vpsId>', 'VPS id')
    .option('--tools-image <image>', 'Optional runtime tools image override')
    .action(async (vpsId, opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/vps/${encodeURIComponent(vpsId)}/retry-attach`, {
        method: 'POST',
        body: { tools_image: String(opts.toolsImage ?? '').trim() }
      });
      printJson(response);
    });

  vps
    .command('sync-agent')
    .description('Push current backup-agent settings (including HMAC secret) to a running host agent')
    .argument('<vpsId>', 'VPS id')
    .action(async (vpsId, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/vps/${encodeURIComponent(vpsId)}/sync-agent`, {
        method: 'POST'
      });
      printJson(response);
    });

  vps
    .command('delete')
    .description('Delete one VPS')
    .argument('<vpsId>', 'VPS id')
    .action(async (vpsId, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/vps/${encodeURIComponent(vpsId)}`, {
        method: 'DELETE'
      });
      printJson(response);
    });
}
