import { enDusuk, hizmetSatiri, metinKacis, tl } from '../../src/data/hizmetler';
import { BAGLANTILAR, type BaglantiTuru } from '../../src/uye/ortak';
import { type Profil, profilAc } from '../_lib/profil';
import { ayarlariOku, bagliMi, semaHazirla, type UyeEnv } from '../_lib/uyelik';

// Örnek profiller statik sayfadır. Statik karşılığı olmayan adreste onaylı astroloğun sayfası şablondan üretilir.
export const onRequestGet: PagesFunction<UyeEnv> = async (ctx) => {
  const statik = await ctx.next();
  if (statik.status !== 404 || !bagliMi(ctx.env)) return statik;
  await semaHazirla(ctx.env.DB);
  const satir = await ctx.env.DB.prepare('SELECT * FROM profiller WHERE slug = ? AND goster = 1').bind(String(ctx.params.id)).first<Profil>();
  if (!satir) return statik;
  const url = new URL(ctx.request.url);
  const { kurallar, randevuAcik } = await ayarlariOku(ctx.env);
  const p = profilAc(satir, kurallar), adres = `https://burclarlayasiyorum.com/astrologlar/${p.id}/`, baslik = `${p.ad}, ${p.alan} | Burçlarla Yaşıyorum`;
  const sablon = await ctx.env.ASSETS.fetch(new URL('/astrolog-sablonu/', url));
  if (!sablon.ok) return statik;
  const yaz: Record<string, (e: Element) => void> = {
    foto: (e) => { e.setAttribute('src', p.foto); e.setAttribute('alt', p.ad); },
    ad: (e) => { e.setInnerContent(p.ad); },
    alan: (e) => { e.setInnerContent(p.alan); },
    etiketler: (e) => { e.setInnerContent(p.etiketler.map((x) => `<span class="rozet beyaz">${metinKacis(x)}</span>`).join(''), { html: true }); },
    fiyat: (e) => { e.setInnerContent(p.hizmetler.length ? tl(enDusuk(p.hizmetler)) : 'Yakında'); },
    deneyim: (e) => { e.setInnerContent(p.deneyim ? `${p.deneyim} yıl` : 'Yeni başlıyor'); },
    hakkinda: (e) => { e.setInnerContent(p.hakkinda.split(/\n+/).map((x) => `<p>${metinKacis(x)}</p>`).join(''), { html: true }); },
    video: (e) => { if (p.video) e.setInnerContent(`<h2>Tanıtım videosu</h2><video class="tanitim" controls playsinline preload="none" poster="${p.foto}" src="${p.video}"></video>`, { html: true }); else e.remove(); },
    baglantilar: (e) => {
      const l = Object.entries(p.baglantilar).map(([t, u]) => `<a class="dugme ikincil kucuk-dugme" href="${metinKacis(u)}" target="_blank" rel="noopener noreferrer nofollow">${BAGLANTILAR[t as BaglantiTuru][0]}</a>`).join('');
      if (l) e.setInnerContent(l, { html: true }); else e.remove();
    },
    'randevu-durum': (e) => { if (randevuAcik) e.setInnerContent('Boş saatlerden seç'); },
    'randevu-al': (e) => { if (randevuAcik && p.hizmetler.length) e.replace(`<a class="dugme" href="/randevu/?astrolog=${p.id}">Randevu al</a>`, { html: true }); },
    hizmetler: (e) => { e.setInnerContent(p.hizmetler.map(hizmetSatiri).join(''), { html: true }); },
  };
  const meta = (deger: string) => ({ element: (e: Element) => { e.setAttribute('content', deger); } });
  const r = new HTMLRewriter()
    .on('[data-p]', { element: (e) => yaz[e.getAttribute('data-p')!]?.(e) })
    .on('title', { element: (e) => { e.setInnerContent(baslik); } })
    .on('meta[name=robots]', { element: (e) => { e.remove(); } })
    .on('meta[name=description]', meta(`${p.ad}: ${p.alan}`)).on('meta[property="og:description"]', meta(`${p.ad}: ${p.alan}`))
    .on('meta[property="og:title"]', meta(baslik)).on('meta[property="og:url"]', meta(adres))
    .on('link[rel=canonical]', { element: (e) => { e.setAttribute('href', adres); } })
    .transform(sablon);
  return new Response(r.body, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' } });
};
