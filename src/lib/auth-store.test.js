import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let tmpDir;
let authFile;
const origEnv = {};

before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pccli-test-'));
  authFile = path.join(tmpDir, 'pccli-auth.json');
  origEnv.PCCLI_AUTH_FILE = process.env.PCCLI_AUTH_FILE;
  process.env.PCCLI_AUTH_FILE = authFile;
});

after(() => {
  process.env.PCCLI_AUTH_FILE = origEnv.PCCLI_AUTH_FILE ?? '';
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

// Re-import after env is set (dynamic import to pick up the env override)
async function getStore() {
  // Reset module cache by adding a cache-busting param
  const { loadAuthState, saveAuthState, clearAuthState, getAuthFilePath } = await import('./auth-store.js');
  return { loadAuthState, saveAuthState, clearAuthState, getAuthFilePath };
}

test('getAuthFilePath respects PCCLI_AUTH_FILE env override', async () => {
  const { getAuthFilePath } = await getStore();
  assert.equal(getAuthFilePath(), authFile);
});

test('loadAuthState returns empty state when file does not exist', async () => {
  const { loadAuthState } = await getStore();
  const state = loadAuthState();
  assert.equal(state.token, '');
  assert.equal(state.user, null);
});

test('saveAuthState writes token and user, loadAuthState reads it back', async () => {
  const { saveAuthState, loadAuthState } = await getStore();
  saveAuthState({ token: 'tok123', user: { id: 'u1', email: 'a@b.com' } });
  const state = loadAuthState();
  assert.equal(state.token, 'tok123');
  assert.deepEqual(state.user, { id: 'u1', email: 'a@b.com' });
});

test('saveAuthState sets file permissions to 0600', async () => {
  const { saveAuthState } = await getStore();
  saveAuthState({ token: 'tok-perms', user: null });
  const stat = fs.statSync(authFile);
  const mode = stat.mode & 0o777;
  assert.equal(mode, 0o600, `expected 0600, got ${mode.toString(8)}`);
});

test('clearAuthState empties the token', async () => {
  const { saveAuthState, clearAuthState, loadAuthState } = await getStore();
  saveAuthState({ token: 'to-clear', user: { id: 'u2' } });
  clearAuthState();
  const state = loadAuthState();
  assert.equal(state.token, '');
});

test('loadAuthState handles malformed JSON gracefully', async () => {
  const { loadAuthState } = await getStore();
  fs.writeFileSync(authFile, 'not-json', 'utf-8');
  const state = loadAuthState();
  assert.equal(state.token, '');
  assert.equal(state.user, null);
});

test('getAuthFilePath honors XDG_CONFIG_HOME when PCCLI_AUTH_FILE is unset', async () => {
  const savedPCCLI = process.env.PCCLI_AUTH_FILE;
  const savedXDG = process.env.XDG_CONFIG_HOME;
  delete process.env.PCCLI_AUTH_FILE;
  process.env.XDG_CONFIG_HOME = '/custom/xdg';
  try {
    const { getAuthFilePath } = await getStore();
    assert.equal(getAuthFilePath(), '/custom/xdg/pocketcargo/pccli-auth.json');
  } finally {
    if (savedPCCLI === undefined) {
      delete process.env.PCCLI_AUTH_FILE;
    } else {
      process.env.PCCLI_AUTH_FILE = savedPCCLI;
    }
    if (savedXDG === undefined) {
      delete process.env.XDG_CONFIG_HOME;
    } else {
      process.env.XDG_CONFIG_HOME = savedXDG;
    }
  }
});

test('loadAuthState warns on permissive mode but still reads', async () => {
  // Skip on Windows where file modes aren't enforced.
  if (process.platform === 'win32') {
    return;
  }
  const { saveAuthState, loadAuthState } = await getStore();
  saveAuthState({ token: 'leaky-token', user: { id: 'u3' } });
  fs.chmodSync(authFile, 0o644);

  const origWrite = process.stderr.write.bind(process.stderr);
  const captured = [];
  process.stderr.write = (chunk) => {
    captured.push(String(chunk));
    return true;
  };
  try {
    const state = loadAuthState();
    assert.equal(state.token, 'leaky-token', 'read must still succeed');
    const warning = captured.join('');
    assert.match(warning, /permissive mode/);
    assert.match(warning, /chmod 600/);
  } finally {
    process.stderr.write = origWrite;
    fs.chmodSync(authFile, 0o600);
  }
});
