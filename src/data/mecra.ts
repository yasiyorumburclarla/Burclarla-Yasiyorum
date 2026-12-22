// Satılık reklam alanları: marka görseli + bağlantı. Site, panel ve sunucu birlikte kullanır.
// Adreslerde ve sınıflarda "reklam" yerine "mecra" yazar, yoksa reklam engelleyiciler kartı gizler. Etiket her zaman "Reklam"dır.
import { metinKacis as k } from './hizmetler';
export const MECRA_YER = {
  ana: ['Ana sayfa', 'Instagram videoları ile haftalık yorumlar arasında, tam genişlik.', 2],
  burc: ['Burç sayfaları', '12 burç ve 78 burç uyumu sayfasında. İstersen tek burç seçersin.', 1],
  haftalik: ['Haftalık yorum', 'Yorumların arasında, burcunu okuyanın yolu üzerinde.', 2],
  blog: ['Blog yazıları', 'Yazı bittikten hemen sonra.', 3],
} as const;
export type MecraYeri = keyof typeof MECRA_YER;
export type Mecra = { id: string; marka: string; yazi: string; adres: string; gorsel: string };
export const mecraHtml = (m: Mecra, ornek = false) => `<div class="mecra-gorsel">${m.gorsel ? `<img src="${k(m.gorsel)}" alt="" width="1200" height="800">` : ''}</div>
  <div class="mecra-bilgi"><div><span class="rozet beyaz">Reklam</span>${ornek ? ' <span class="rozet altin">Örnek, yalnızca önizlemede görünür</span>' : ''}<strong>${k(m.marka)}</strong><p>${k(m.yazi)}</p></div>${m.adres ? `<a class="dugme ikincil" href="${k(m.adres)}" target="_blank" rel="sponsored noopener noreferrer nofollow">Siteye git</a>` : ''}</div>`;
