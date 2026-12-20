import { spawn } from 'node:child_process';
import { normalizeBaseUrl } from './client.js';

export function getBaseUrl(command) {
  const opts = command?.optsWithGlobals?.() || command?.opts?.() || {};
  return normalizeBaseUrl(opts.baseUrl);
}

export function openUrl(url) {
  const opener = process.platform === 'darwin'
    ? 'open'
    : process.platform === 'win32'
      ? 'start'
      : 'xdg-open';

  const child = spawn(opener, [url], {
    detached: true,
    stdio: 'ignore',
    shell: process.platform === 'win32'
  });
  child.unref();
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
