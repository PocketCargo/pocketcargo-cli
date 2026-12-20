import { createClient } from '../lib/client.js';
import { requireAuth } from '../lib/auth.js';
import { getBaseUrl } from '../lib/command-context.js';
import { printJson } from '../lib/output.js';
import { readStdinText, readTextFile, stripTrailingNewline } from '../lib/input.js';

function findField(response, key) {
  const items = Array.isArray(response?.items) ? response.items : [];
  return items.find((item) => item?.key === key) || null;
}

async function resolveSettingValue(value, opts) {
  if (opts.stdin && opts.file) {
    throw new Error('Use either --stdin or --file, not both');
  }
  if (opts.stdin) {
    if (value !== undefined) {
      throw new Error('Do not pass a value argument with --stdin');
    }
    return stripTrailingNewline(await readStdinText());
  }
  if (opts.file) {
    if (value !== undefined) {
      throw new Error('Do not pass a value argument with --file');
    }
    return stripTrailingNewline(await readTextFile(opts.file, 'setting value file'));
  }
  if (value === undefined) {
    throw new Error('Provide <value>, --file <path>, or --stdin');
  }
  return String(value);
}

export function registerSettingsCommands(program) {
  const settings = program
    .command('settings')
    .description('Manage installation settings stored in PocketCargo SQLite');

  settings
    .command('list')
    .description('List installation settings (secret values are redacted)')
    .option('--group <group>', 'Filter by setting group, e.g. dns, ingress, backup, provider, runtime, release, ssh, cli')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send('/api/settings/config', { method: 'GET' });
      const group = String(opts.group || '').trim();
      if (!group) {
        printJson(response);
        return;
      }
      const items = Array.isArray(response?.items) ? response.items.filter((item) => item?.group === group) : [];
      printJson({ items });
    });

  settings
    .command('get')
    .description('Get one installation setting by key')
    .argument('<key>', 'Setting key, e.g. ingress.base_domain')
    .action(async (key, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send('/api/settings/config', { method: 'GET' });
      const field = findField(response, String(key || '').trim());
      if (!field) {
        throw new Error(`Unknown setting: ${key}`);
      }
      printJson(field);
    });

  settings
    .command('set')
    .description('Set one installation setting value')
    .argument('<key>', 'Setting key, e.g. ingress.base_domain')
    .argument('[value]', 'Setting value; omit when using --file or --stdin')
    .option('-f, --file <path>', 'Read value from a local file')
    .option('--stdin', 'Read value from standard input')
    .action(async (key, value, opts, cmd) => {
      const settingKey = String(key || '').trim();
      if (!settingKey) {
        throw new Error('Setting key is required');
      }
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const resolved = await resolveSettingValue(value, opts);
      const response = await client.send('/api/settings/config', {
        method: 'PUT',
        body: { values: { [settingKey]: resolved } }
      });
      printJson({
        ok: true,
        key: settingKey,
        setting: findField(response, settingKey)
      });
    });

  settings
    .command('clear')
    .description('Clear one installation setting value')
    .argument('<key>', 'Setting key, e.g. dns.cloudflare_token')
    .action(async (key, _opts, cmd) => {
      const settingKey = String(key || '').trim();
      if (!settingKey) {
        throw new Error('Setting key is required');
      }
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send('/api/settings/config', {
        method: 'PUT',
        body: { clear: [settingKey] }
      });
      printJson({
        ok: true,
        key: settingKey,
        setting: findField(response, settingKey)
      });
    });
}
