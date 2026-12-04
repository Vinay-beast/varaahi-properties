import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

function localWranglerConfig() {
  const source = new URL('./wrangler.jsonc', import.meta.url);
  const { config, error } = ts.parseConfigFileTextToJson(source.pathname, readFileSync(source, 'utf8'));
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));

  // Let Vite serve its modules before the Worker handles page requests in dev.
  const liveCatalogue = process.env.VARAAHI_LIVE_CATALOGUE === '1';
  const localPath = liveCatalogue ? './.wrangler.live.local.json' : './.wrangler.local.json';
  const local = new URL(localPath, import.meta.url);
  config.assets.run_worker_first = false;
  if (liveCatalogue) {
    config.d1_databases = config.d1_databases.map(binding => binding.binding === 'DB'
      ? { ...binding, binding: 'LIVE_CATALOGUE_DB', remote: true }
      : binding);
    config.r2_buckets = config.r2_buckets.map(binding => binding.binding === 'MEDIA'
      ? { ...binding, binding: 'LIVE_CATALOGUE_MEDIA', remote: true }
      : binding);
  }
  const json = JSON.stringify(config, null, 2);
  if (!existsSync(local) || readFileSync(local, 'utf8') !== json) writeFileSync(local, json);
  return localPath;
}

export default defineConfig({
  site: 'https://varaahiproperties.com',
  output: 'server',
  session: false,
  adapter: cloudflare({
    imageService: 'passthrough',
    ...(process.argv[2] === 'dev' && { configPath: localWranglerConfig() }),
  }),
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0, sourcemap: false }, define: { __SITE_BUILD_ID__: JSON.stringify(Date.now().toString(36)) } },
  devToolbar: { enabled: false },
});
