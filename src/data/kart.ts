// Vitrin kartı. Hem derlemede (örnek profiller) hem tarayıcıda (onaylı astrologlar) aynı HTML üretilir.
import type { Hizmet } from '../uye/ortak';
import { enDusuk, hizmetOzeti, metinKacis as k, type Puan, puanYaz, tl } from './hizmetler';
import { IKON, svg } from './ikonlar';
export type KartVerisi = { id: string; ad: string; alan: string; kategori: string; hizmetler: Hizmet[]; foto: string; puan?: Puan | null; ornek?: boolean };
const ikon = (ad: 'yildiz' | 'kamera') => `<span class="ikon">${svg(IKON[ad], 18)}</span>`;
export const kartHtml = (a: KartVerisi) => `<article class="astrolog" data-kategori="${k(a.kategori)}">
  <div class="astrolog-foto"><img src="${k(a.foto)}" alt="${k(a.ad)}" width="620" height="731" loading="lazy">${a.ornek ? '<span class="rozet altin">Örnek profil</span>' : ''}</div>
  <div class="astrolog-bilgi">
    <h3>${k(a.ad)}</h3>
    <p>${k(a.alan)}</p>
    <div class="satir-ikon altin-ikon">${ikon('yildiz')} <span>${puanYaz(a.puan)}</span></div>
    <div class="satir-ikon">${ikon('kamera')} ${hizmetOzeti(a.hizmetler)}</div>
    <div class="astrolog-alt"><span><strong>${tl(enDusuk(a.hizmetler))}</strong>’den</span><a class="dugme kucuk-dugme" href="/astrologlar/${k(a.id)}/" aria-label="${k(a.ad)} profilini incele">İncele</a></div>
  </div>
</article>`;
