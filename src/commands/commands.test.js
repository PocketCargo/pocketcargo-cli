import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Command } from 'commander';
import { registerAuthCommands } from './auth.js';
import { registerVpsCommands } from './vps.js';
import { registerInstancesCommands } from './instances.js';
import { registerInstanceCommands } from './instance.js';
import { registerSettingsCommands } from './settings.js';
import { registerImagesCommands } from './images.js';

function buildProgram() {
  const program = new Command();
  program.exitOverride();
  registerAuthCommands(program);
  registerVpsCommands(program);
  registerInstancesCommands(program);
  registerInstanceCommands(program);
  registerSettingsCommands(program);
  registerImagesCommands(program);
  return program;
}

function subcommandNames(parent) {
  return parent.commands.map((c) => c.name());
}

test('auth group registers login, logout, whoami', () => {
  const prog = buildProgram();
  const auth = prog.commands.find((c) => c.name() === 'auth');
  assert.ok(auth, 'auth command exists');
  const names = subcommandNames(auth);
  assert.ok(names.includes('login'), `auth has login, got: ${names}`);
  assert.ok(names.includes('logout'), `auth has logout, got: ${names}`);
  assert.ok(names.includes('whoami'), `auth has whoami, got: ${names}`);
});

test('vps group registers host lifecycle and bootstrap commands', () => {
  const prog = buildProgram();
  const vps = prog.commands.find((c) => c.name() === 'vps');
  assert.ok(vps, 'vps command exists');
  const names = subcommandNames(vps);
  for (const expected of ['list', 'get', 'create', 'bootstrap', 'credentials', 'doctor', 'attach', 'retry-attach', 'sync-agent', 'delete']) {
    assert.ok(names.includes(expected), `vps has ${expected}, got: ${names}`);
  }
});

test('vps bootstrap supports bootstrap and credential options', () => {
  const prog = buildProgram();
  const vps = prog.commands.find((c) => c.name() === 'vps');
  const bootstrap = vps.commands.find((c) => c.name() === 'bootstrap');
  assert.ok(bootstrap, 'vps bootstrap exists');
  const opts = bootstrap.options.map((o) => o.long);
  for (const expected of ['--name', '--ip', '--local', '--ssh-user', '--ssh-port', '--ssh-key', '--ssh-key-file', '--password', '--password-file', '--fingerprint', '--no-rotate-credentials']) {
    assert.ok(opts.includes(expected), `vps bootstrap has ${expected}, got: ${opts}`);
  }
});

test('vps create supports provider size and credential files', () => {
  const prog = buildProgram();
  const vps = prog.commands.find((c) => c.name() === 'vps');
  const create = vps.commands.find((c) => c.name() === 'create');
  assert.ok(create, 'vps create exists');
  const opts = create.options.map((o) => o.long);
  for (const expected of ['--provider-size', '--ssh-key-file', '--password-file', '--configure-ssh']) {
    assert.ok(opts.includes(expected), `vps create has ${expected}, got: ${opts}`);
  }
});

test('instances create supports image id and domain TLS options', () => {
  const prog = buildProgram();
  const instances = prog.commands.find((c) => c.name() === 'instances');
  const create = instances.commands.find((c) => c.name() === 'create');
  assert.ok(create, 'instances create exists');
  const opts = create.options.map((o) => o.long);
  for (const expected of ['--image-id', '--domain', '--domain-cert-mode', '--origin-cert-file', '--origin-key-file']) {
    assert.ok(opts.includes(expected), `instances create has ${expected}, got: ${opts}`);
  }
});

test('instances group registers create, start, stop, delete', () => {
  const prog = buildProgram();
  const instances = prog.commands.find((c) => c.name() === 'instances');
  assert.ok(instances, 'instances command exists');
  const names = subcommandNames(instances);
  assert.ok(names.includes('create'), `instances has create, got: ${names}`);
  assert.ok(names.includes('start'), `instances has start, got: ${names}`);
  assert.ok(names.includes('stop'), `instances has stop, got: ${names}`);
  assert.ok(names.includes('delete'), `instances has delete, got: ${names}`);
});

test('instance group registers get, start, restart, stop, delete, backup, backups, logs, restore', () => {
  const prog = buildProgram();
  const instance = prog.commands.find((c) => c.name() === 'instance');
  assert.ok(instance, 'instance command exists');
  const names = subcommandNames(instance);
  for (const expected of ['get', 'start', 'restart', 'stop', 'delete', 'backup', 'backups', 'logs', 'restore']) {
    assert.ok(names.includes(expected), `instance has ${expected}, got: ${names}`);
  }
});


test('instance group registers domain commands and options', () => {
  const prog = buildProgram();
  const instance = prog.commands.find((c) => c.name() === 'instance');
  assert.ok(instance, 'instance command exists');
  const domain = instance.commands.find((c) => c.name() === 'domain');
  assert.ok(domain, 'instance domain exists');
  const names = subcommandNames(domain);
  for (const expected of ['get', 'set', 'clear']) {
    assert.ok(names.includes(expected), `instance domain has ${expected}, got: ${names}`);
  }
  const set = domain.commands.find((c) => c.name() === 'set');
  const opts = set.options.map((o) => o.long);
  for (const expected of ['--domain', '--cert-mode', '--origin-cert-file', '--origin-key-file', '--clear-origin-cert']) {
    assert.ok(opts.includes(expected), `instance domain set has ${expected}, got: ${opts}`);
  }
});

test('settings and images groups are registered', () => {
  const prog = buildProgram();
  const settings = prog.commands.find((c) => c.name() === 'settings');
  const images = prog.commands.find((c) => c.name() === 'images');
  assert.ok(settings, 'settings command exists');
  assert.ok(images, 'images command exists');
  for (const expected of ['list', 'get', 'set', 'clear']) {
    assert.ok(subcommandNames(settings).includes(expected), `settings has ${expected}`);
  }
  for (const expected of ['list', 'add', 'update', 'delete', 'discover']) {
    assert.ok(subcommandNames(images).includes(expected), `images has ${expected}`);
  }
});

test('instance versions registers image staging command', () => {
  const prog = buildProgram();
  const instance = prog.commands.find((c) => c.name() === 'instance');
  const versions = instance.commands.find((c) => c.name() === 'versions');
  const names = subcommandNames(versions);
  assert.ok(names.includes('image'), `instance versions has image, got: ${names}`);
  const image = versions.commands.find((c) => c.name() === 'image');
  const opts = image.options.map((o) => o.long);
  for (const expected of ['--image-id', '--default-image', '--use-current']) {
    assert.ok(opts.includes(expected), `instance versions image has ${expected}, got: ${opts}`);
  }
});
