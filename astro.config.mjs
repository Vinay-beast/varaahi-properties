import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  site: 'https://varaahiproperties.com',
  output: 'server',
  session: false,
  adapter: cloudflare({
    imageService: 'passthrough',
    configPath: process.env.VARAAHI_DEV_CONFIG,
    persistState: process.env.VARAAHI_DEV_STATE && { path: process.env.VARAAHI_DEV_STATE },
  }),
  vite: { plugins: [tailwindcss()], build: { assetsInlineLimit: 0, sourcemap: false }, define: { __SITE_BUILD_ID__: JSON.stringify(Date.now().toString(36)) } },
  devToolbar: { enabled: false },
});
