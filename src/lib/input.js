import fs from 'node:fs/promises';
import path from 'node:path';

export async function readTextFile(filePath, label = 'file') {
  const raw = String(filePath ?? '').trim();
  if (!raw) {
    throw new Error(`${label} path is required`);
  }
  return fs.readFile(path.resolve(raw), 'utf8');
}

export async function readStdinText() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

export function stripTrailingNewline(value) {
  return String(value ?? '').replace(/\r?\n$/, '');
}
