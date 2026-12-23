import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://burclarlayasiyorum.com',
  integrations: [sitemap({ filter: (page) => !/\/(admin|burcum|bildirimler|cevrimdisi|astrologlar\/.+|astrolog-sablonu|giris|uye-ol|hesabim|randevu|sifre-[a-z]+|kvkk|uyelik-kosullari)\/?/.test(page.replace(/^https?:\/\/[^/]+/, '')) })],
});
