#!/usr/bin/env node
import { Command } from 'commander';
import { registerAuthCommands } from './commands/auth.js';
import { registerVpsCommands } from './commands/vps.js';
import { registerInstancesCommands } from './commands/instances.js';
import { registerInstanceCommands } from './commands/instance.js';
import { registerSettingsCommands } from './commands/settings.js';
import { registerImagesCommands } from './commands/images.js';
import { getAuthFilePath } from './lib/auth-store.js';
import { normalizeBaseUrl } from './lib/client.js';
import { printJson } from './lib/output.js';

function formatCliError(error) {
  if (error?.response && typeof error.response === 'object') {
    if (typeof error.response.error === 'string' && error.response.error.trim()) {
      return error.response.error.trim();
    }
    if (typeof error.response.message === 'string' && error.response.message.trim()) {
      return error.response.message.trim();
    }
  }
  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message.trim();
  }
  return String(error);
}

const program = new Command();

program
  .name('pccli')
  .description('PocketCargo CLI for self-hosted PocketCargo')
  .option('-b, --base-url <url>', 'PocketCargo base URL (default: http://127.0.0.1:8090)')
  .showHelpAfterError();

registerAuthCommands(program);
registerVpsCommands(program);
registerInstancesCommands(program);
registerInstanceCommands(program);
registerSettingsCommands(program);
registerImagesCommands(program);

program
  .command('config')
  .description('Show local config info')
  .action(() => {
    printJson({
      baseUrl: normalizeBaseUrl(program.opts().baseUrl),
      authFile: getAuthFilePath(),
      tokenOverrideEnv: 'PCCLI_TOKEN'
    });
  });

program.parseAsync(process.argv).catch((error) => {
  process.stderr.write(`Error: ${formatCliError(error)}\n`);
  process.exit(1);
});
