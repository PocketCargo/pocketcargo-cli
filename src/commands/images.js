import { createClient } from '../lib/client.js';
import { requireAuth } from '../lib/auth.js';
import { getBaseUrl } from '../lib/command-context.js';
import { printJson } from '../lib/output.js';

export function registerImagesCommands(program) {
  const images = program
    .command('images')
    .description('Manage custom application image versions');

  images
    .command('list')
    .description('List the application image catalog and installation default')
    .action(async (_opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send('/api/settings/images', { method: 'GET' });
      printJson(response);
    });

  images
    .command('add')
    .description('Add an application image version to the catalog')
    .requiredOption('--name <name>', 'Application name')
    .requiredOption('--version <version>', 'Application version label')
    .requiredOption('--image <image>', 'Container image reference with explicit tag or digest')
    .action(async (opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send('/api/settings/images', {
        method: 'POST',
        body: {
          name: String(opts.name || '').trim(),
          version: String(opts.version || '').trim(),
          image: String(opts.image || '').trim()
        }
      });
      printJson({ ok: true, image: response });
    });

  images
    .command('update')
    .description('Replace an existing application image catalog entry')
    .argument('<id>', 'Catalog entry id')
    .requiredOption('--name <name>', 'Application name')
    .requiredOption('--version <version>', 'Application version label')
    .requiredOption('--image <image>', 'Container image reference with explicit tag or digest')
    .action(async (id, opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const response = await client.send(`/api/settings/images/${encodeURIComponent(String(id || '').trim())}`, {
        method: 'PUT',
        body: {
          name: String(opts.name || '').trim(),
          version: String(opts.version || '').trim(),
          image: String(opts.image || '').trim()
        }
      });
      printJson({ ok: true, image: response });
    });

  images
    .command('delete')
    .description('Delete an application image catalog entry')
    .argument('<id>', 'Catalog entry id')
    .action(async (id, _opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      await client.send(`/api/settings/images/${encodeURIComponent(String(id || '').trim())}`, {
        method: 'DELETE'
      });
      printJson({ ok: true, id: String(id || '').trim() });
    });

  images
    .command('discover')
    .description('Discover semantic-version tags from a public container registry repository')
    .argument('[repository]', 'Repository or image reference, e.g. ghcr.io/pocketcargo/pocketbase')
    .option('-r, --repository <repository>', 'Repository or image reference')
    .action(async (repositoryArg, opts, cmd) => {
      const client = createClient(getBaseUrl(cmd));
      requireAuth(client);
      const repository = String(opts.repository || repositoryArg || '').trim();
      const response = await client.send('/api/settings/images/discover', {
        method: 'GET',
        query: { repository }
      });
      printJson(response);
    });
}
