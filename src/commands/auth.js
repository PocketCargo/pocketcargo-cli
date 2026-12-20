import { createClient } from '../lib/client.js';
import { clearAuthState, saveAuthState } from '../lib/auth-store.js';
import { getBaseUrl, openUrl, sleep } from '../lib/command-context.js';
import { printJson } from '../lib/output.js';

export function registerAuthCommands(program) {
  const auth = program.command('auth').description('Authentication commands');

  auth
    .command('login')
    .description('Login in browser with device flow')
    .option('--no-open', 'Do not auto-open browser; print URL only')
    .option('--timeout <seconds>', 'Max wait time for approval', '600')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      const timeoutSeconds = Number(opts.timeout);
      if (!Number.isFinite(timeoutSeconds) || timeoutSeconds < 10) {
        throw new Error('--timeout must be a number >= 10');
      }

      const start = await client.send('/api/pocketcargo/cli-auth/start', {
        method: 'POST',
        token: '',
        body: {}
      });

      const sessionId = String(start?.session_id || '');
      const deviceCode = String(start?.device_code || '');
      const verificationUrl = String(start?.verification_url || '');
      if (!sessionId || !deviceCode || !verificationUrl) {
        throw new Error('Invalid start response from server');
      }

      process.stdout.write(`Open this URL to continue login:\n${verificationUrl}\n`);
      process.stdout.write(`User code: ${String(start?.user_code || '(not provided)')}\n`);
      if (opts.open !== false) {
        try {
          openUrl(verificationUrl);
        } catch {
          // Fall back to manual browser open.
        }
      }

      const deadline = Date.now() + timeoutSeconds * 1000;
      let intervalSeconds = Number(start?.interval || 3);
      if (!Number.isFinite(intervalSeconds) || intervalSeconds < 1) {
        intervalSeconds = 3;
      }

      let approved = false;
      while (Date.now() < deadline) {
        await sleep(intervalSeconds * 1000);
        const statusResp = await client.send('/api/pocketcargo/cli-auth/status', {
          method: 'GET',
          token: '',
          query: {
            session_id: sessionId,
            device_code: deviceCode
          }
        });

        const status = String(statusResp?.status || '');
        if (status === 'approved') {
          approved = true;
          break;
        }
        if (status === 'pending') {
          const nextInterval = Number(statusResp?.interval || intervalSeconds);
          if (Number.isFinite(nextInterval) && nextInterval >= 1) {
            intervalSeconds = nextInterval;
          }
          continue;
        }
        if (status === 'expired') {
          throw new Error('Login session expired before approval');
        }
        if (status === 'denied') {
          throw new Error('Login session denied');
        }
        if (status === 'exchanged') {
          throw new Error('Login session already exchanged');
        }
        throw new Error(`Unexpected login status: ${status || 'unknown'}`);
      }

      if (!approved) {
        throw new Error('Login approval timed out');
      }

      const response = await client.send('/api/pocketcargo/cli-auth/exchange', {
        method: 'POST',
        token: '',
        body: {
          session_id: sessionId,
          device_code: deviceCode
        }
      });

      const token = String(response?.token || '');
      if (!token) {
        throw new Error('Exchange response does not include token');
      }

      const user = response?.record || null;
      client.saveAuth(token, user);
      saveAuthState({ token, user });
      printJson({
        ok: true,
        baseUrl: client.baseUrl,
        user: {
          id: user?.id || null,
          email: user?.email || null
        }
      });
    });

  auth
    .command('methods')
    .description('List user auth methods from PocketBase')
    .action(async (_opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      const response = await client.send('/api/collections/users/auth-methods', {
        method: 'GET',
        token: ''
      });
      printJson(response);
    });

  auth
    .command('whoami')
    .description('Show current logged-in user')
    .action(async (_opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      if (!client.authStore.isValid) {
        throw new Error('Not logged in');
      }

      const response = await client.send('/api/collections/users/auth-refresh', {
        method: 'POST'
      });
      const token = String(response?.token || client.authStore.token || '');
      const user = response?.record || client.authStore.user || null;
      if (token) {
        saveAuthState({ token, user });
      }
      printJson({
        ok: true,
        tokenValid: true,
        user
      });
    });

  auth
    .command('logout')
    .description('Clear local auth token')
    .action(async () => {
      clearAuthState();
      printJson({
        ok: true,
        message: 'Logged out'
      });
    });
}
