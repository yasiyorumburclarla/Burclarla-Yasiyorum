import rss from '@astrojs/rss';
import { SITE } from '../site.config';
import { haftalar, yazilar } from '../data/icerik';
export async function GET(context: { site: URL }) {
  const h = (await haftalar()).map((x) => ({ title: x.data.baslik, description: x.data.ozet, pubDate: x.data.baslangic, link: `/haftalik/${x.id}/` }));
  const b = (await yazilar()).map((x) => ({ title: x.data.baslik, description: x.data.aciklama, pubDate: x.data.tarih, link: `/blog/${x.id}/` }));
  return rss({ title: SITE.ad, description: SITE.slogan, site: context.site, items: [...h, ...b].sort((a, c) => c.pubDate.valueOf() - a.pubDate.valueOf()) });
}
