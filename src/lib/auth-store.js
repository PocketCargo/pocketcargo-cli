import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function defaultConfigDir() {
  const xdg = String(process.env.XDG_CONFIG_HOME || '').trim();
  const base = xdg ? path.resolve(xdg) : path.join(os.homedir(), '.config');
  return path.join(base, 'pocketcargo');
}

export function getAuthFilePath() {
  const override = String(process.env.PCCLI_AUTH_FILE || '').trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(defaultConfigDir(), 'pccli-auth.json');
}

export function loadAuthState() {
  const file = getAuthFilePath();
  try {
    warnIfWorldOrGroupReadable(file);
    const raw = fs.readFileSync(file, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      token: String(parsed?.token || ''),
      user: parsed?.user || null
    };
  } catch {
    return {
      token: '',
      user: null
    };
  }
}

function warnIfWorldOrGroupReadable(file) {
  if (process.platform === 'win32') {
    return;
  }
  let st;
  try {
    st = fs.statSync(file);
  } catch {
    return;
  }
  // mode & 0o077 catches any group/other access bit (read/write/exec).
  // The auth file should be strictly owner-only (0o600). Warn but don't
  // refuse to read — operators may have intentional setups, and a CLI
  // hard-fail on a token file is worse than printing a warning.
  if ((st.mode & 0o077) !== 0) {
    const mode = (st.mode & 0o777).toString(8).padStart(3, '0');
    process.stderr.write(
      `pccli: warning: auth file ${file} has permissive mode ${mode}; should be 600. ` +
        `Fix with: chmod 600 ${file}\n`
    );
  }
}

export function saveAuthState(state) {
  const file = getAuthFilePath();
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(
    file,
    JSON.stringify(
      {
        token: String(state?.token || ''),
        user: state?.user || null
      },
      null,
      2
    ),
    { encoding: 'utf-8', mode: 0o600 }
  );
  // chmod after write to override any restrictive umask
  fs.chmodSync(file, 0o600);
}

export function clearAuthState() {
  saveAuthState({ token: '', user: null });
}
