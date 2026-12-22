// Hizmet türleri. Astro sayfaları, tarayıcı ve Pages Functions birlikte kullanır.
import type { Hizmet, HizmetTuru } from '../uye/ortak';
import { IKON, svg } from './ikonlar';
export const HIZMET: Record<HizmetTuru, { ad: string; kisa: string; ikon: 'kamera' | 'ses' | 'yazi' }> = {
  goruntulu: { ad: 'Görüntülü görüşme', kisa: 'görüntülü', ikon: 'kamera' },
  yazisma: { ad: 'Yazışmalı görüşme', kisa: 'yazışmalı', ikon: 'yazi' },
  sesli: { ad: 'Sesli görüşme', kisa: 'sesli', ikon: 'ses' },
};
export const metinKacis = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const tl = (n: number) => `${String(Math.round(Number(n))).replace(/\B(?=(\d{3})+$)/g, '.')} TL`;
export const hizmetOzeti = (hizmetler: Hizmet[]) => {
  const m = [...new Set(hizmetler.map((h) => HIZMET[h.tur].kisa))].join(', ');
  return m.charAt(0).toLocaleUpperCase('tr') + m.slice(1);
};
export const enDusuk = (hizmetler: Hizmet[]) => Math.min(...hizmetler.map((h) => h.fiyat));
export const hizmetSatiri = (h: Hizmet) =>
  `<li><span class="ikon">${svg(IKON[HIZMET[h.tur].ikon], 26)}</span><span><strong>${HIZMET[h.tur].ad}</strong><span class="soluk kucuk">${Number(h.sure)} dakika</span></span><strong class="fiyat">${tl(h.fiyat)}</strong></li>`;
export type Puan = { ort: number; adet: number };
export const puanYaz = (p?: Puan | null) => (p?.adet ? `<strong>${p.ort.toFixed(1).replace('.', ',')}</strong> (${p.adet} değerlendirme)` : 'Henüz değerlendirme yok');
export const yildizlar = (n: number) => `<span class="yildiz" role="img" aria-label="5 üzerinden ${n}">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;
