import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve, sep } from 'node:path';

const testToken = process.env.VARAAHI_E2E_TOKEN;
const liveCatalogue = !testToken && process.env.VARAAHI_LIVE_CATALOGUE === '1';
const config = JSON.parse(readFileSync('wrangler.jsonc', 'utf8'));
let configPath = resolve(liveCatalogue ? '.wrangler.live.local.json' : '.wrangler.dev.json');
let statePath;

// Vite needs to serve its own assets before the Worker handles page requests.
config.assets = { ...config.assets, directory: resolve('public'), run_worker_first: false };
config.main = resolve('src/worker.ts');

if (liveCatalogue) {
 config.d1_databases = config.d1_databases.map(binding => binding.binding === 'DB'
  ? { ...binding, binding: 'LIVE_CATALOGUE_DB', remote: true } : binding);
 config.r2_buckets = config.r2_buckets.map(binding => binding.binding === 'MEDIA'
  ? { ...binding, binding: 'LIVE_CATALOGUE_MEDIA', remote: true } : binding);
}

if (testToken) {
 mkdirSync('.wrangler', { recursive:true });
 const workspace = mkdtempSync(resolve('.wrangler/e2e-'));
 configPath = resolve(workspace, 'wrangler.json');
 statePath = resolve(workspace, 'state');
 config.vars = { ...config.vars, SETUP_TOKEN:testToken, PASSWORD_PEPPER:testToken, TURNSTILE_SITE_KEY:'' };
 config.d1_databases = config.d1_databases.map(binding=>({...binding,migrations_dir:resolve(binding.migrations_dir)}));
}

writeFileSync(configPath, JSON.stringify(config));
if (statePath) {
 const migrations = spawnSync(process.execPath, [
  'node_modules/wrangler/bin/wrangler.js', 'd1', 'migrations', 'apply', 'DB',
  '--local', '--config', configPath, '--persist-to', statePath
 ], {stdio:'inherit',env:{...process.env,CI:'true'}});
 if (migrations.status !== 0) process.exit(migrations.status ?? 1);
}

const server = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs','dev','--host','127.0.0.1',...process.argv.slice(2)], {
 stdio:'inherit',
 env:{...process.env,VARAAHI_DEV_CONFIG:relative(process.cwd(),configPath).split(sep).join('/'),...(statePath?{VARAAHI_DEV_STATE:statePath}:{})}
});
server.on('error', error=>{console.error(error.message);process.exitCode=1;});
server.on('exit', code=>{process.exitCode=code ?? 1;});
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.kill(signal));
