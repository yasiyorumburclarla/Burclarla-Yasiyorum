import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://burclarlayasiyorum.com',
  integrations: [sitemap({ filter: (page) => !page.includes('/admin') && !/\/astrologlar\/.+/.test(page) })],
});
